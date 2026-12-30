# Outage-proof pump monitoring for Home Assistant

Count and time your pump on the device that measures it, not in Home Assistant. An outage then can't lose a run, stretch a time or set off a false alert.

| The problem | The fix |
|---|---|
| Runs during a Wi-Fi, router or Home Assistant outage are never counted | The device keeps a running total and sends it when it reconnects |
| The hourly count drops, and low-count alerts keep firing until the hour passes | The hourly count is worked out from that total, so it stays right |
| A high-level alarm that comes and goes during an outage is never reported | The Shelly i4 counts and times alarms too, so you hear about it afterwards |
| Times are rounded to the 10-second reporting interval | The device times each start and stop itself, to about a second |

## What it did on my sump pump

This was after a long, heavy rain, with the pump running about every 3.6 minutes. Most of the year it runs far less, and in dry weeks not at all.

| | Measured in Home Assistant | Measured on the plug |
|---|---|---|
| Pump runs seen with the router off for about 14 minutes | 0 | 4 |
| Runs in the past hour, after that outage | fell from 17 to 13 | stayed at 16 to 17 |
| Pump interval recorded across an outage | 17.8 min (wrong) | 3.5 and 3.6 min* |
| Run time, 38 runs | 30 or 40 s | 26 to 29 s |
| Home Assistant hears that the pump stopped | 9 to 19 s after the plug | about 1 s after it stops |

\* From two shorter network drops later the same day. The other rows compare the same pump runs.

## Pick your device

### ESPHome power plug

For plugs with the CSE7766 power chip, such as Athom plugs. Add this to your plug's YAML:

```yaml
substitutions:
  pump_on_watts: "50"  # above idle, well below normal running watts

packages:
  pump: github://neilbrookins/outage-proof-pump-monitor/packages/pump-cycles.yaml@main
```

All the settings are explained at the top of [`packages/pump-cycles.yaml`](packages/pump-cycles.yaml). See [`examples/athom-plug.yaml`](examples/athom-plug.yaml) for a complete plug.

If your plug has its own `cse7766` sensor, give it an `id:` and set `power_chip_id` to match.

### Shelly i4 Gen3 (stock firmware)

For a pump that is wired to an i4 input.

1. Add three virtual Number components, shown as labels, with "persisted" turned on:
   - 200: Pump cycles total (cycles)
   - 201: Last run time (s)
   - 202: Last off time (min)
2. Add [`shelly/i4-pump-cycles.js`](shelly/i4-pump-cycles.js) as a script and set `PUMP_INPUT` at the top.
3. Start it, and turn on "Run on startup."
4. If the new sensors don't show up in Home Assistant, reload the Shelly integration.

If a high-level alarm is wired to another input, set `ALARM_INPUT` too (or -1 if you have none), and add three more Numbers the same way:

   - 203: High level alarms total (alarms)
   - 204: Last alarm duration (s)
   - 205: Last alarm start (Unix time)

### Home Assistant

- [`home-assistant/pump_cycles_per_hour.yaml`](home-assistant/pump_cycles_per_hour.yaml) turns either device's total into runs in each of the past three hours. Change the lines marked EDIT.
- [`home-assistant/low_count_alert.yaml`](home-assistant/low_count_alert.yaml) is an example alert for when the pump suddenly runs much less.
- [`home-assistant/missed_alarm.yaml`](home-assistant/missed_alarm.yaml) sends one "already cleared" message for an alarm that came and went unseen, with no duplicate for alarms you saw live.

## After a power cut

The pit or tank fills while the power is off, so the pump (and the high-level alarm) may already be on when the device starts. That run and alarm are counted, because the pump lost power too. After any other restart, such as a firmware update, a pump that is already running is not counted twice.

The i4 has no clock until it reaches the internet again. It works out when the alarm started once it does.

I tested the i4 by cutting its power and the router, then restoring its power with the input already on. The alarm's start and end matched my notes to the minute.

## Limits

- The device needs power. An ESPHome plug can lose the last few minutes of counts in a power cut, because Athom's package saves to flash every 5 minutes.
- The running total can start again from 0 when you change the plug's setup. The hourly counts carry on correctly.
- Live alerts still need the network. This protects the history, not the notification.
- After an outage you get the full count, but only the last run's times.
- After a restart, a time is skipped if the device didn't see it start.
- On a plug, counting a run that is already going when the power returns works on ESP8266 plugs only. An ESP32 plug skips that run.

## Credits

Built and tested on my own pumps (sump, condensate and sewer) with help from Claude, an AI assistant.

## License

MIT. Use it, adapt it, share it.
