import assert from "node:assert/strict";
import { after, before, mock, test } from "node:test";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";

process.env.JWT_SECRET = "test-secret";
process.env.NODE_ENV = "production"; // stops server.js from listening itself
mock.method(mongoose, "connect", async () => {});

const { default: server, io } = await import("../server.js");
const { default: User } = await import("../models/User.js");
const { default: Message } = await import("../models/Message.js");
const { generateToken } = await import("../lib/utils.js");

const password = "secret-password";
const makeUser = (name) =>
  new User({
    fullName: name,
    email: `${name}@example.com`,
    password: bcrypt.hashSync(password, 4),
  });
const alice = makeUser("alice");
const bob = makeUser("bob");
const users = [alice, bob];

let base, markSeen;

before(async () => {
  mock.method(User, "findOne", async ({ email }) =>
    users.find((user) => user.email === email)
  );
  mock.method(User, "findById", (id) => ({
    select: async () => users.find((user) => user.id === id),
  }));
  mock.method(User, "create", async (data) => new User(data));
  mock.method(Message, "create", async (data) => new Message(data));
  markSeen = mock.method(Message, "updateOne", async () => {});

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await io.close();
  server.closeAllConnections();
});

const call = async (method, path, { json, token } = {}) => {
  const res = await fetch(base + path, {
    method,
    headers: { "Content-Type": "application/json", ...(token && { token }) },
    body: json && JSON.stringify(json),
  });
  return res.json();
};

// Minimal Socket.IO client over HTTP polling.
const openSocket = async (auth, query = "") => {
  const url = `${base}/socket.io/?EIO=4&transport=polling${query}`;
  const { sid } = JSON.parse((await (await fetch(url)).text()).slice(1));
  const poll = async () => (await fetch(`${url}&sid=${sid}`)).text();
  await fetch(`${url}&sid=${sid}`, {
    method: "POST",
    body: `40${JSON.stringify(auth)}`,
  });
  return { reply: await poll(), poll };
};

test("signup and login never return the password hash", async () => {
  const signup = await call("POST", "/api/auth/signup", {
    json: { fullName: "carol", email: "carol@example.com", password },
  });
  const login = await call("POST", "/api/auth/login", {
    json: { email: alice.email, password },
  });
  for (const res of [signup, login]) {
    assert.equal(res.success, true);
    assert.equal("password" in res.userData, false);
  }
});

test("wrong password and unknown email get the same answer", async () => {
  const login = (email) =>
    call("POST", "/api/auth/login", { json: { email, password: "nope" } });
  const wrong = await login(alice.email);
  assert.deepEqual(wrong, { success: false, message: "Invalid Credentials" });
  assert.deepEqual(wrong, await login("nobody@example.com"));
});

test("a socket without a valid token is refused", async () => {
  const spoofed = await openSocket({}, `&userId=${bob.id}`);
  const invalid = await openSocket({ token: "bad" });
  assert.match(spoofed.reply, /^44.*Unauthorized/);
  assert.match(invalid.reply, /^44.*Unauthorized/);
});

test("a message is delivered live to the receiver", async () => {
  const socket = await openSocket({ token: generateToken(bob._id) });
  assert.match(socket.reply, /^40/);

  await call("POST", `/api/messages/send/${bob.id}`, {
    token: generateToken(alice._id),
    json: { text: "hello bob" },
  });

  let received = socket.reply;
  for (let i = 0; i < 3 && !received.includes("newMessage"); i++) {
    received += await socket.poll();
  }
  assert.match(received, /newMessage.*hello bob/);
});

test("marking a message as seen is limited to its receiver", async () => {
  await call("PUT", "/api/messages/mark/abc", {
    token: generateToken(alice._id),
  });
  const [filter] = markSeen.mock.calls[0].arguments;
  assert.equal(filter._id, "abc");
  assert.equal(String(filter.receiverId), alice.id);
});
