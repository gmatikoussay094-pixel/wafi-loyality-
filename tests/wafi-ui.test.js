const assert = require("node:assert/strict");
const fs = require("node:fs");
const read = (p) => fs.readFileSync(p, "utf8");
const app = read("web/app.js");
const config = read("web/config.js");
const wallet = read("web/index.html");
const merchant = read("web/merchant/index.html");
const control = read("web/control/index.html");
assert.match(config, /zcboislgiahvgohgvkvm\.supabase\.co/);
assert.match(config, /sb_publishable_/);
assert.doesNotMatch(config, /service_role|secret|sb_secret_/i);
assert.match(app, /functions\/wafi-api/);
assert.match(app, /functions\/wafi-control-api/);
for (const action of ["wallet","list_my_merchants","update_merchant_profile","lookup_card","enroll_card","add_stamp","redeem_reward","overview","list_merchants","set_merchant_status","create_factory_batch","list_batches","get_batch_cards"]) {
  assert.ok(app.includes(action), "Missing WAFI action: " + action);
}
assert.match(wallet, /data-page="wallet"/);
assert.match(merchant, /data-page="merchant"/);
assert.match(control, /data-page="control"/);
assert.doesNotMatch(app, /xbpbmwbhohispfcwwdcp|from\(['"]shops['"]\)|from\(['"]profiles['"]\)/);
console.log("WAFI UI contract checks passed.");
