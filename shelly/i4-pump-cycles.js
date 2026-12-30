// Outage-proof pump counter and timer for a Shelly i4 Gen3 (stock firmware).
//
// Counts and times each pump run on the i4 itself, so a Wi-Fi, router or Home
// Assistant outage cannot lose or stretch a run. Results are kept in virtual
// components, which are saved through reboots.

// ---- SETTINGS: change these to match your i4 ----
let INPUT = 1;                 // input id your pump is wired to (0 to 3)
let TOTAL = 'number:200';      // virtual Number: Pump cycles total (cycles)
let RUN_TIME = 'number:201';   // virtual Number: Last run time (s)
let OFF_TIME = 'number:202';   // virtual Number: Last off time (min)
// ---- No changes needed below ----

let total = Virtual.getHandle(TOTAL);
let runTime = Virtual.getHandle(RUN_TIME);
let offTime = Virtual.getHandle(OFF_TIME);
let count = total.getValue();
let started = 0;  // 0 = not seen since the i4 restarted, so that time is skipped
let stopped = 0;

function isOn() {
  return Shelly.getComponentStatus('input', INPUT).state === true;
}
let was = isOn();  // a pump already running at startup is not counted again

function check() {
  let on = isOn();
  if (on === was) return;
  was = on;
  let t = Shelly.getUptimeMs();
  if (on) {
    count = count + 1;
    total.setValue(count);
    if (stopped) offTime.setValue(Math.round((t - stopped) / 600) / 100);
    started = t;
  } else {
    if (started) runTime.setValue(Math.round((t - started) / 100) / 10);
    stopped = t;
  }
}
Shelly.addStatusHandler(check);
