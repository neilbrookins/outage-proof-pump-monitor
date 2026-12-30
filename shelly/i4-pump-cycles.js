// Outage-proof pump counter and timer for a Shelly i4 Gen3 (stock firmware).
//
// Counts and times each pump run, and each high-level alarm, on the i4 itself,
// so a Wi-Fi, router, Home Assistant or power outage cannot lose one. Results
// are kept in virtual components, which are saved through reboots.

// ---- SETTINGS: change these to match your i4 ----
let PUMP_INPUT = 1;              // input id your pump is wired to (0 to 3)
let TOTAL = 'number:200';        // virtual Number: Pump cycles total (cycles)
let RUN_TIME = 'number:201';     // virtual Number: Last run time (s)
let OFF_TIME = 'number:202';     // virtual Number: Last off time (min)

let ALARM_INPUT = 0;             // input id of the high-level alarm, -1 for none
let ALARMS = 'number:203';       // virtual Number: Alarms total (alarms)
let ALARM_TIME = 'number:204';   // virtual Number: Last alarm duration (s)
let ALARM_START = 'number:205';  // virtual Number: Last alarm start (Unix time)
// ---- No changes needed below ----

function uptime() { return Shelly.getUptimeMs(); }
function round(x, places) { return Math.round(x * places) / places; }

// After a power loss the pump lost power too, so one that is already on is a
// new run and is counted. After any other restart it was counted before.
// reset_reason: 1 = power on, 9 = low voltage
let sys = Shelly.getComponentStatus('sys');
let powerLoss = uptime() < 60000 && (sys.reset_reason === 1 || sys.reset_reason === 9);

// Calls onStart(time) and onStop(time) when an input changes
function Watcher(input, onStart, onStop) {
  function isOn() { return Shelly.getComponentStatus('input', input).state === true; }
  let was = powerLoss ? false : isOn();
  return function () {
    let on = isOn();
    if (on === was) return;
    was = on;
    if (on) onStart(uptime()); else onStop(uptime());
  };
}

// A time whose start was not seen since the i4 restarted is skipped
function pumpWatcher() {
  let total = Virtual.getHandle(TOTAL);
  let runTime = Virtual.getHandle(RUN_TIME);
  let offTime = Virtual.getHandle(OFF_TIME);
  let count = total.getValue();
  let started = 0, stopped = 0;
  return Watcher(PUMP_INPUT, function (t) {
    count = count + 1;
    total.setValue(count);
    if (stopped) offTime.setValue(round((t - stopped) / 60000, 100));
    started = t;
  }, function (t) {
    if (started) runTime.setValue(round((t - started) / 1000, 10));
    stopped = t;
  });
}

function alarmWatcher() {
  let alarms = Virtual.getHandle(ALARMS);
  let duration = Virtual.getHandle(ALARM_TIME);
  let startTime = Virtual.getHandle(ALARM_START);
  let count = alarms.getValue();
  let started = 0;
  // The i4 has no clock until it reaches the internet after a power loss, so
  // keep trying, then work back to when the alarm started. 0 = not known yet.
  function saveStart() {
    let now = Shelly.getComponentStatus('sys').unixtime;
    if (now) startTime.setValue(Math.round(now - (uptime() - started) / 1000));
    else Timer.set(10000, false, saveStart);
  }
  return Watcher(ALARM_INPUT, function (t) {
    let waiting = started && !startTime.getValue();
    started = t;
    duration.setValue(0);
    if (!waiting) { startTime.setValue(0); saveStart(); }
    count = count + 1;
    alarms.setValue(count);  // last, so the other two are already new
  }, function (t) {
    if (started) duration.setValue(round((t - started) / 1000, 10));
  });
}

let checks = [pumpWatcher()];
if (ALARM_INPUT >= 0) checks.push(alarmWatcher());
function check() { for (let i = 0; i < checks.length; i++) checks[i](); }
Shelly.addStatusHandler(check);
check();
