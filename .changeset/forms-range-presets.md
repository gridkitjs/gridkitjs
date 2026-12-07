---
"@gridkitjs/forms": minor
---

`DateRangeInput`, `DateTimeRangeInput` and `TimeRangeInput` take
`presets`: ranges to choose whole, as rules (kept as the rule) or fixed
ends. A date or date-time range lists them before the calendar in its
popup, or behind a presets button (`gridkit-forms-presets-button`, named
"Presets") with `picker={false}`; a time range always shows the button, and
takes `onOpenChange` for its popup. Choosing one commits it with `source`
and `trigger` `"preset"` and `changedEnd: "both"`, and the preset the value
equals is marked chosen. None show unless given: `commonDatePresets` holds
today, yesterday, this week, the last 7 days, this month, last month, this
quarter and year to date, and `relativePreset(id, rule, label?)` makes one.

While a date or date-time range's value is a rule, the box shows its name
at its start (`gridkit-forms-range-rule`, "Last 7 days"), read with each
end, beside the days it stands for today; display mode writes "Last 7 days
(Nov 19 – 25, 2026)", and a plain form submits the rule as JSON under
`<name>.rule` beside the days. `commonDatePresets`, `relativePreset`,
`resolveDateRange`, `DatePreset` and `DateRuleContext` are re-exported from
forms-core.
