import type { SegmentType } from "../date/layout";
import type { RelativeDateRule } from "../date/relative";
import { localeKey } from "../localeKey";
import type { Severity } from "./severity";

/**
 * Every string the forms show or announce of their own: validation
 * messages, button names, counters, display-mode text and the message
 * summary, so the forms can speak a language other than English. A message
 * that names something takes a function, so a translation can put it where
 * its own grammar wants it. Counts print in the locale's digits: "1,000"
 * under `"en"`, "1.000" under `"de-DE"`.
 *
 * A minor release may add keys. `resolveFormsMessages` lays a partial set
 * over the defaults, so a translation without a new key shows its English
 * default until it gains one.
 */
export interface FormsMessages {
  /** A required field is empty. */
  required: string;
  /** A required checkbox is not checked. */
  requiredChecked: string;
  /** A required switch is off. */
  requiredOn: string;
  /** A required choice list has nothing chosen. */
  requiredChoice: string;
  /** The text is shorter than `minLength`. */
  tooShort: (min: number) => string;
  /** The text is longer than `maxLength`. */
  tooLong: (max: number) => string;
  /** The text does not match `pattern`. */
  patternMismatch: string;
  /** A custom parser's fallback when the text cannot be read. */
  unreadable: string;
  /** A number field's text is not a number. */
  notANumber: string;
  /** A number field's text groups digits where the field does not; names its separators. */
  numberGrouping: (decimal: string, group: string) => string;
  /** A number field holding JS numbers was given more digits than one keeps exactly. */
  numberTooPrecise: string;
  /** A number is below `min`, written as the field writes numbers. */
  rangeUnderflow: (min: string) => string;
  /** A number is above `max`, written as the field writes numbers. */
  rangeOverflow: (max: string) => string;
  /** A number is off its step, written as the field writes numbers. */
  stepMismatch: (step: string) => string;
  /** A date or time is before `min`, written as display mode writes it. */
  tooEarly: (limit: string) => string;
  /** A date or time is after `max`, written as display mode writes it. */
  tooLate: (limit: string) => string;
  /** A day `isDateDisabled` marks unavailable. */
  dateUnavailable: string;
  /** A date's segments are partly filled. */
  dateIncomplete: string;
  /** A time's segments are partly filled, or a 12-hour time has no AM or PM. */
  timeIncomplete: string;
  /** A date's month has no such day: 31 February. */
  dateNonexistent: string;
  /** Text that is not a date; `example` is today as the field writes it. */
  dateUnreadable: (example: string) => string;
  /** Text that is not a time; `example` is a time as the field writes it. */
  timeUnreadable: (example: string) => string;
  /** A year typed with three digits. */
  dateYearDigits: string;
  /** A wall clock in an hour the clocks skipped, read as the hour after: `typed` and `read` as the field writes times. */
  timeSkipped: (typed: string, read: string) => string;
  /** A wall clock in an hour that happens twice, read with `offset` ("GMT+02:00"). */
  timeRepeated: (time: string, offset: string) => string;
  /** A wall clock in an hour the clocks skipped, refused. */
  timeNonexistent: (typed: string) => string;
  /** A wall clock in an hour that happens twice, refused. */
  timeAmbiguous: (typed: string) => string;
  /** A segment's name, read with the field's label: "month". */
  dateSegmentName: (type: SegmentType) => string;
  /** What an empty segment shows: "mm". */
  dateSegmentPlaceholder: (type: SegmentType) => string;
  /** An empty segment's value, as a screen reader reads it. */
  segmentEmpty: string;
  /** The button that opens a date input's calendar, and the calendar popup itself. */
  chooseDate: string;
  /** The button that opens a time input's time columns, and their popup. */
  chooseTime: string;
  /** The button that opens a date-time input's calendar and time columns, and their popup. */
  chooseDateTime: string;
  /** The button that opens a date range input's range calendar, and its popup. */
  chooseDateRange: string;
  /** A time picker's button that chooses the time it is now. */
  pickerNow: string;
  /** A date-time picker's button that closes it. */
  pickerDone: string;
  /** The button that opens a period input's picker, and the picker popup itself. */
  choosePeriod: string;
  /** A period picker's button to the year before. */
  previousYear: string;
  /** A period picker's button to the year after. */
  nextYear: string;
  /** A year picker's button to the twelve years before. */
  previousYears: string;
  /** A year picker's button to the twelve years after. */
  nextYears: string;
  /** A calendar's button to the month before. */
  previousMonth: string;
  /** A calendar's button to the month after. */
  nextMonth: string;
  /** A calendar's view of months and years, which its title opens. */
  chooseMonthYear: string;
  /** The list of years in a calendar's month and year view. */
  calendarYears: string;
  /** The heading of a calendar's column of week numbers, as a screen reader reads it. */
  weekColumn: string;
  /** A week number in a calendar, as a screen reader reads it. */
  weekLabel: (week: number) => string;
  /** Read after the first day of a range in a calendar. */
  calendarRangeStart: string;
  /** Read after the last day of a range in a calendar. */
  calendarRangeEnd: string;
  /** A relative rule's name, for a preset or a rule held as the value: "Last 7 days", "This month". */
  relativeRangeLabel: (rule: RelativeDateRule) => string;
  /** Written after a time range's end on the day after its start: "22:00 – 06:00 +1". */
  rangeNextDay: string;
  /** What `rangeNextDay` means, read with the end it follows: "next day". */
  rangeNextDayLabel: string;
  /** A rule held as a range input's value in display mode; `dates` are the days it stands for now, as the input writes them. */
  relativeRangeDisplay: (label: string, dates: string) => string;
  /** A range input's list of presets, and the button that opens it where there is no calendar. */
  presetsLabel: string;
  /** Written before a quarter: "Q3 2026". */
  periodQuarterPrefix: string;
  /** Written before a fiscal year: "FY2026". */
  fiscalYearPrefix: string;
  /** Written before a fiscal period: "FY2026 P04". */
  fiscalPeriodPrefix: string;
  /** Text that is not a period; `example` is the current period as the field writes it. */
  periodUnreadable: (example: string) => string;
  /** Text that is not a duration; `example` is 90 minutes as the field writes them. */
  durationUnreadable: (example: string) => string;
  /** A negative duration where the field takes none. */
  durationNegative: string;
  /** A commit refused without a message, or a check that failed. */
  checkFailed: string;
  /** The clear button's accessible name. */
  clear: string;
  /** The password reveal button's accessible name. */
  showPassword: string;
  /** A number input's stepper button that steps up. */
  increase: string;
  /** A number input's stepper button that steps down. */
  decrease: string;
  /** A range input's first end, read with the field's label. */
  rangeStart: string;
  /** A range input's second end, read with the field's label. */
  rangeEnd: string;
  /** Drawn between a range input's two ends. */
  rangeSeparator: string;
  /** A range with only a start, in display mode; `start` as the input writes it. */
  rangeFrom: (start: string) => string;
  /** A range with only an end, in display mode; `end` as the input writes it. */
  rangeUpTo: (end: string) => string;
  /** A range's end comes before its start, and the input does not swap them. */
  rangeReversed: string;
  /** A half-open range's start is its end, so it holds nothing. */
  rangeEmpty: string;
  /** A range spans less than its minimum, written as the input writes spans. */
  rangeTooShort: (span: string) => string;
  /** A range spans more than its maximum, written as the input writes spans. */
  rangeTooLong: (span: string) => string;
  /** A range input's span, shown after its end. */
  rangeSpanLabel: (span: string) => string;
  /** An amount input's number, read with the field's label. */
  amountLabel: string;
  /** An amount input's currency picker, read with the field's label. */
  currencyLabel: string;
  /** An amount was entered with no currency chosen. */
  currencyRequired: string;
  /** A quantity input's number, read with the field's label. */
  quantityLabel: string;
  /** A quantity input's unit picker, read with the field's label. */
  unitLabel: string;
  /** A quantity was entered with no unit chosen. */
  unitRequired: string;
  /** A masked field's text leaves required slots empty. */
  maskIncomplete: string;
  /** An IBAN has the wrong length for its country, or fails its check digits. */
  ibanInvalid: string;
  /** A card number fails its check digit. */
  cardNumberInvalid: string;
  /** An IPv4 address has a part above 255, or one with a leading zero. */
  ipv4Invalid: string;
  /** Text that is not one plain e-mail address. */
  invalidEmail: string;
  /** The visible character counter. */
  counter: (count: number, max: number) => string;
  /** The counter's description, read with the control. */
  counterLabel: (max: number) => string;
  /** Announced as typing pauses near the limit. */
  charactersLeft: (left: number) => string;
  /** Announced as typing pauses over the limit. */
  charactersOver: (over: number) => string;
  /** Announced while an input loads. */
  loading: string;
  /** Read beside the dash an empty field shows in display mode. */
  emptyValue: string;
  /** A checked checkbox in display mode, and its event text. */
  displayChecked: string;
  /** An unchecked checkbox in display mode, and its event text. */
  displayUnchecked: string;
  /** A switch that is on, in display mode. */
  displayOn: string;
  /** A switch that is off, in display mode. */
  displayOff: string;
  /** The marker on an optional field's label. */
  optional: string;
  /** The help button's accessible name. */
  fieldHelp: string;
  /** A search input's placeholder. */
  searchPlaceholder: string;
  /** The button beside a choice list's search box that opens its options. */
  showOptions: string;
  /** Shown in a choice list that has no options at all. */
  noOptions: string;
  /** Announced once a choice list's search has settled on its options. */
  resultCount: (count: number) => string;
  /** Announced once a choice list's search has settled on none; `query` as typed. */
  noMatches: (query: string) => string;
  /** Announced as an option is ticked or unticked in a list taking several values. */
  selectedCount: (count: number) => string;
  /** Shown in a choice list whose source searches only from `min` characters. */
  typeMore: (min: number) => string;
  /** Shown and announced when a choice list's options failed to load. */
  optionsFailed: string;
  /** The row that asks a failed choice list's source again. */
  retry: string;
  /** The count of chosen options a collapsed field does not show: "+3". */
  moreChosen: (count: number) => string;
  /** The same count read by a screen reader: "and 3 more". */
  moreChosenLabel: (count: number) => string;
  /** The name of the list of chosen options' chips. */
  chosenList: string;
  /** A chip's remove button. */
  removeChoice: (label: string) => string;
  /** Announced as a chip is removed. */
  choiceRemoved: (label: string) => string;
  /** The row that chooses every option shown. */
  selectAll: string;
  /** The same row when the list holds only the options loaded so far. */
  selectAllLoaded: (count: number) => string;
  /** The row that creates an option from the search text. */
  createOption: (text: string) => string;
  /** Shown when the app could not create an option from `text`. */
  createFailed: (text: string) => string;
  /** A chosen key whose option no longer exists; `label` is the key as text. */
  optionMissing: (label: string) => string;
  /** A lookup's typed code that no record has. */
  lookupNoMatch: (code: string) => string;
  /** A lookup's typed code that more than one record has. */
  lookupSeveral: (code: string) => string;
  /**
   * A lookup's custom validity while its code is checked, so a submit then
   * is refused; never shown as a message.
   */
  lookupChecking: string;
  /** A lookup's code the source failed to check. */
  lookupFailed: string;
  /** The header of a lookup's code column. */
  lookupCode: string;
  /** The header of a lookup's description column. */
  lookupDescription: string;
  /** A record chosen in a lookup, as a chip's name and announcements read it. */
  lookupChosen: (code: string, description: string) => string;
  /** The name of a lookup's button that opens its picker; `label` is the field's, `""` without one. */
  lookupOpenPicker: (label: string) => string;
  /** The title of a lookup's picker dialog; `label` is the field's, `""` without one. */
  lookupPickerTitle: (label: string) => string;
  /** The label of a lookup picker's search field when the app defines none. */
  lookupSearch: string;
  /** The button that commits a lookup picker's choice. */
  lookupChoose: string;
  /** The button that closes a lookup picker with nothing chosen. */
  lookupCancel: string;
  /** The name of a lookup picker's strip of chosen records. */
  lookupChosenRecords: string;
  /** A lookup's value that the app's current filters no longer admit; `code` is its code. */
  lookupFilteredOut: (code: string) => string;
  /** The header of a lookup's recently chosen records, above its suggestions. */
  lookupRecent: string;
  /** The button in a lookup's picker that creates a record from the search text. */
  lookupNew: string;
  /** The name of a lookup's link or button that opens its record; `code` is the record's code. */
  lookupOpenRecord: (code: string) => string;
  /** More options chosen than `maxCount` allows. */
  tooManyChoices: (max: number) => string;
  /** Fewer options chosen than `minCount` asks for. */
  tooFewChoices: (min: number) => string;
  /** Shown and announced once `maxCount` options are chosen. */
  maxChoicesReached: (max: number) => string;
  /** The name of a tag input's list of entries. */
  tagEntries: string;
  /** Announced and shown as a tag input refuses an entry it already holds. */
  duplicateTag: (tag: string) => string;
  /** A tag input holding entries its check refuses; `tags` lists them. */
  invalidTags: (count: number, tags: string) => string;
  /** Read after an entry its check refuses. */
  notValid: string;
  /** A transfer list's list of the options not chosen: its title and name. */
  available: string;
  /** A transfer list's list of the chosen options: its title and name. */
  chosen: string;
  /** The button moving the ticked options into the list titled `to`. */
  moveSelected: (to: string) => string;
  /** The button moving every option shown into the list titled `to`. */
  moveAll: (to: string) => string;
  /** The button moving the ticked chosen options one place up. */
  moveUp: string;
  /** The button moving the ticked chosen options one place down. */
  moveDown: string;
  /** Announced as options move into the list titled `to`. */
  itemsMoved: (count: number, to: string) => string;
  /** A file input's button: "Choose files", or "Choose a file" for one. */
  chooseFiles: (multiple: boolean) => string;
  /** A file input's button while files are dragged over it. */
  dropFiles: string;
  /**
   * The hint under a file input's button: the accepted types, joined per
   * locale, and the largest size, each `null` when not limited.
   */
  fileHint: (types: string | null, maxSize: string | null) => string;
  /** A whole kind of file in a hint, from an `accept` entry such as `image/*`. */
  fileKind: (kind: string) => string;
  /** A file larger than a file input takes; `max` is the size printed. */
  fileTooLarge: (name: string, max: string) => string;
  /** A file smaller than a file input's `minSize`; `min` is the size printed. */
  fileTooSmall: (name: string, min: string) => string;
  /** A file of 0 bytes. */
  fileEmpty: (name: string) => string;
  /** A file of a type a file input does not accept. */
  fileType: (name: string) => string;
  /** A file input holding, or offered, more files than `maxFiles`. */
  tooManyFiles: (max: number) => string;
  /** The message of a required file input left empty. */
  requiredFile: string;
  /** A file's remove button. */
  removeFile: (name: string) => string;
  /** Announced as a file is removed. */
  fileRemoved: (name: string) => string;
  /** Announced as files are added. */
  filesAdded: (count: number) => string;
  /** A file's upload under way; `percent` is the progress printed, `null` when unknown. */
  fileUploading: (percent: string | null) => string;
  /** A file the app has uploaded. */
  fileUploaded: string;
  /** Read before a message, naming its severity. */
  severityLabel: (severity: Severity) => string;
  /** How many messages of one severity a summary holds. */
  severityCount: (severity: Severity, count: number) => string;
  /** The message summary's title. */
  messageSummaryTitle: (count: number) => string;
}

type CountFormat = (count: number) => string;

/**
 * Count formats already built, one per locale: building an
 * `Intl.NumberFormat` costs far more than using one.
 */
const countFormats = new Map<string, CountFormat>();

/** A count in `locale`'s digits and separators, whole. */
function countFormat(locale: Intl.LocalesArgument): CountFormat {
  const key = localeKey(locale);
  let format = countFormats.get(key);
  if (format === undefined) {
    const numberFormat = new Intl.NumberFormat(locale, {
      maximumFractionDigits: 0,
    });
    format = (count) => numberFormat.format(count);
    countFormats.set(key, format);
  }
  return format;
}

const SEVERITY_LABELS: Readonly<Record<Severity, string>> = {
  error: "Error",
  warning: "Warning",
  info: "Information",
  success: "Success",
};

const SEGMENT_NAMES: Readonly<Record<SegmentType, string>> = {
  year: "year",
  month: "month",
  day: "day",
  hour: "hour",
  minute: "minute",
  second: "second",
  dayPeriod: "AM/PM",
  quarter: "quarter",
  period: "period",
};

const SEGMENT_PLACEHOLDERS: Readonly<Record<SegmentType, string>> = {
  year: "yyyy",
  month: "mm",
  day: "dd",
  hour: "--",
  minute: "--",
  second: "--",
  dayPeriod: "--",
  quarter: "-",
  period: "--",
};

/** "day", "fiscal quarter": a rule's unit as words. */
function unitWords(unit: string, fiscal: boolean | undefined): string {
  return fiscal === true && (unit === "quarter" || unit === "year")
    ? `fiscal ${unit}`
    : unit;
}

/** A rule's English name: "Today", "Last month", "Last 7 days", "Year to date". */
function relativeLabel(rule: RelativeDateRule, n: CountFormat): string {
  switch (rule.kind) {
    case "period": {
      const { offset } = rule;
      const unit = unitWords(rule.unit, rule.fiscal);
      const units = counted(n, Math.abs(offset), [unit, `${unit}s`]);
      const days = rule.unit === "day";
      if (offset === 0) {
        return days ? "Today" : `This ${unit}`;
      }
      if (offset === -1) {
        return days ? "Yesterday" : `Last ${unit}`;
      }
      if (offset === 1) {
        return days ? "Tomorrow" : `Next ${unit}`;
      }
      return offset < 0 ? `${units} ago` : `In ${units}`;
    }
    case "last":
    case "next": {
      const units = counted(n, rule.count, [rule.unit, `${rule.unit}s`]);
      if (rule.kind === "last") {
        return rule.includeToday
          ? `Last ${units}`
          : `Last ${units} before today`;
      }
      return rule.includeToday ? `Next ${units} from today` : `Next ${units}`;
    }
    case "toDate": {
      const unit = unitWords(rule.unit, rule.fiscal);
      return `${unit.charAt(0).toUpperCase()}${unit.slice(1)} to date`;
    }
  }
}

/** The singular and plural noun a count of each severity takes. */
const SEVERITY_NOUNS: Readonly<Record<Severity, readonly [string, string]>> = {
  error: ["error", "errors"],
  warning: ["warning", "warnings"],
  info: ["note", "notes"],
  success: ["confirmation", "confirmations"],
};

/** "1 character", "3 characters": `count` with the noun in its number. */
function counted(
  n: CountFormat,
  count: number,
  [one, many]: readonly [string, string],
): string {
  return count === 1 ? `1 ${one}` : `${n(count)} ${many}`;
}

/**
 * The forms' own English, counts printed in `locale`'s digits. Without a
 * locale, the runtime's own; that one is `defaultFormsMessages`.
 */
export function createDefaultFormsMessages(
  locale?: Intl.LocalesArgument,
): FormsMessages {
  const n = countFormat(locale);
  const characters = ["character", "characters"] as const;
  return {
    required: "Enter a value",
    requiredChecked: "Check this box to continue",
    requiredOn: "Turn this on to continue",
    requiredChoice: "Choose an option",
    tooShort: (min) => `Enter at least ${counted(n, min, characters)}`,
    tooLong: (max) => `Enter no more than ${counted(n, max, characters)}`,
    patternMismatch: "Enter a value in the expected format",
    unreadable: "This value can't be read",
    notANumber: "Enter a number",
    numberGrouping: (decimal, group) =>
      `Use “${decimal}” for decimals and “${group}” between thousands`,
    numberTooPrecise: "This number has more digits than can be kept exactly",
    rangeUnderflow: (min) => `Enter ${min} or more`,
    rangeOverflow: (max) => `Enter ${max} or less`,
    stepMismatch: (step) => `Enter a multiple of ${step}`,
    tooEarly: (limit) => `Enter ${limit} or later`,
    tooLate: (limit) => `Enter ${limit} or earlier`,
    dateUnavailable: "This date isn't available",
    dateIncomplete: "Complete the date",
    timeIncomplete: "Complete the time",
    dateNonexistent: "This date doesn't exist",
    dateUnreadable: (example) => `Enter a date such as ${example}`,
    timeUnreadable: (example) => `Enter a time such as ${example}`,
    dateYearDigits: "Enter the year with 2 or 4 digits",
    timeSkipped: (typed, read) =>
      `Clocks go forward here: ${typed} is read as ${read}`,
    timeRepeated: (time, offset) => `${time} happens twice; read as ${offset}`,
    timeNonexistent: (typed) =>
      `${typed} doesn't exist here: clocks go forward`,
    timeAmbiguous: (typed) => `${typed} happens twice here: clocks go back`,
    dateSegmentName: (type) => SEGMENT_NAMES[type],
    dateSegmentPlaceholder: (type) => SEGMENT_PLACEHOLDERS[type],
    segmentEmpty: "Empty",
    chooseDate: "Choose date",
    chooseTime: "Choose time",
    chooseDateTime: "Choose date and time",
    chooseDateRange: "Choose dates",
    pickerNow: "Now",
    pickerDone: "Done",
    choosePeriod: "Choose period",
    previousYear: "Previous year",
    nextYear: "Next year",
    previousYears: "Previous years",
    nextYears: "Next years",
    previousMonth: "Previous month",
    nextMonth: "Next month",
    chooseMonthYear: "Choose month and year",
    calendarYears: "Years",
    weekColumn: "Week",
    weekLabel: (week) => `Week ${n(week)}`,
    calendarRangeStart: "start of range",
    calendarRangeEnd: "end of range",
    relativeRangeLabel: (rule) => relativeLabel(rule, n),
    rangeNextDay: "+1",
    rangeNextDayLabel: "next day",
    relativeRangeDisplay: (label, dates) => `${label} (${dates})`,
    presetsLabel: "Presets",
    periodQuarterPrefix: "Q",
    fiscalYearPrefix: "FY",
    fiscalPeriodPrefix: "P",
    periodUnreadable: (example) => `Enter a period such as ${example}`,
    durationUnreadable: (example) => `Enter a duration such as ${example}`,
    durationNegative: "Enter a duration of zero or more",
    checkFailed: "This value could not be checked",
    clear: "Clear",
    showPassword: "Show password",
    increase: "Increase",
    decrease: "Decrease",
    rangeStart: "From",
    rangeEnd: "To",
    rangeSeparator: "–",
    rangeFrom: (start) => `from ${start}`,
    rangeUpTo: (end) => `up to ${end}`,
    rangeReversed: "The end comes before the start",
    rangeEmpty: "The range is empty",
    rangeTooShort: (span) => `The range must span at least ${span}`,
    rangeTooLong: (span) => `The range must span no more than ${span}`,
    rangeSpanLabel: (span) => `Span: ${span}`,
    amountLabel: "Amount",
    currencyLabel: "Currency",
    currencyRequired: "Choose a currency",
    quantityLabel: "Quantity",
    unitLabel: "Unit",
    unitRequired: "Choose a unit",
    maskIncomplete: "Complete this field",
    ibanInvalid: "Enter a valid IBAN",
    cardNumberInvalid: "Enter a valid card number",
    ipv4Invalid: "Enter a valid IPv4 address",
    invalidEmail: "Enter a valid email address",
    counter: (count, max) => `${n(count)}/${n(max)}`,
    counterLabel: (max) => `Up to ${counted(n, max, characters)}`,
    charactersLeft: (left) => `${counted(n, left, characters)} left`,
    charactersOver: (over) => `${counted(n, over, characters)} too many`,
    loading: "Loading",
    emptyValue: "No value",
    displayChecked: "Yes",
    displayUnchecked: "No",
    displayOn: "On",
    displayOff: "Off",
    optional: "optional",
    fieldHelp: "More information",
    searchPlaceholder: "Search",
    showOptions: "Show options",
    noOptions: "No options",
    resultCount: (count) => counted(n, count, ["result", "results"]),
    noMatches: (query) => `No matches for “${query}”`,
    selectedCount: (count) => `${n(count)} selected`,
    typeMore: (min) => `Type at least ${counted(n, min, characters)}`,
    optionsFailed: "Couldn't load the options.",
    retry: "Try again",
    moreChosen: (count) => `+${n(count)}`,
    moreChosenLabel: (count) => `and ${n(count)} more`,
    chosenList: "Chosen",
    removeChoice: (label) => `Remove ${label}`,
    choiceRemoved: (label) => `${label} removed`,
    selectAll: "Select all",
    selectAllLoaded: (count) => `Select all ${n(count)} loaded`,
    createOption: (text) => `Create “${text}”`,
    createFailed: (text) => `Couldn't create “${text}”`,
    optionMissing: (label) => `“${label}” is no longer available`,
    lookupNoMatch: (code) => `No record has the code “${code}”`,
    lookupSeveral: (code) =>
      `Several records have the code “${code}”. Choose one`,
    lookupChecking: "Checking the code…",
    lookupFailed: "The code could not be checked. Try again",
    lookupCode: "Code",
    lookupDescription: "Description",
    lookupChosen: (code, description) => `${code}, ${description}`,
    lookupOpenPicker: (label) =>
      label === "" ? "Search for a record" : `Search for ${label}`,
    lookupPickerTitle: (label) =>
      label === "" ? "Choose a record" : `Choose ${label}`,
    lookupSearch: "Search",
    lookupChoose: "Choose",
    lookupCancel: "Cancel",
    lookupChosenRecords: "Chosen records",
    lookupFilteredOut: (code) =>
      `“${code}” is not available with the current choices`,
    lookupRecent: "Recent",
    lookupNew: "New",
    lookupOpenRecord: (code) => `Open ${code}`,
    tooManyChoices: (max) => `Choose no more than ${n(max)}`,
    tooFewChoices: (min) => `Choose at least ${n(min)}`,
    maxChoicesReached: (max) =>
      max === 1 ? "Up to 1 choice" : `Up to ${n(max)} choices`,
    tagEntries: "Entries",
    duplicateTag: (tag) => `“${tag}” is already added`,
    invalidTags: (count, tags) =>
      count === 1
        ? `1 entry is not valid: ${tags}`
        : `${n(count)} entries are not valid: ${tags}`,
    notValid: "not valid",
    available: "Available",
    chosen: "Chosen",
    moveSelected: (to) => `Move selected to ${to}`,
    moveAll: (to) => `Move all to ${to}`,
    moveUp: "Move up",
    moveDown: "Move down",
    itemsMoved: (count, to) =>
      `${counted(n, count, ["item", "items"])} moved to ${to}`,
    chooseFiles: (multiple) => (multiple ? "Choose files" : "Choose a file"),
    dropFiles: "Drop to add",
    fileHint: (types, maxSize) => {
      if (types === null) {
        return maxSize === null ? "" : `Up to ${maxSize}`;
      }
      return maxSize === null ? types : `${types}, up to ${maxSize}`;
    },
    fileKind: (kind) => `${kind} files`,
    fileTooLarge: (name, max) => `“${name}” is larger than ${max}`,
    fileTooSmall: (name, min) => `“${name}” is smaller than ${min}`,
    fileEmpty: (name) => `“${name}” is empty`,
    fileType: (name) => `“${name}” is not an accepted type`,
    tooManyFiles: (max) => `Up to ${counted(n, max, ["file", "files"])}`,
    requiredFile: "Choose a file",
    removeFile: (name) => `Remove ${name}`,
    fileRemoved: (name) => `${name} removed`,
    filesAdded: (count) => `${counted(n, count, ["file", "files"])} added`,
    fileUploading: (percent) =>
      percent === null ? "Uploading" : `Uploading ${percent}`,
    fileUploaded: "Uploaded",
    severityLabel: (severity) => SEVERITY_LABELS[severity],
    severityCount: (severity, count) =>
      counted(n, count, SEVERITY_NOUNS[severity]),
    messageSummaryTitle: (count) =>
      count === 1
        ? "There is 1 problem with this form"
        : `There are ${n(count)} problems with this form`,
  };
}

/** The forms' own English, which an app's messages replace key by key. */
export const defaultFormsMessages: FormsMessages = createDefaultFormsMessages();

/** The defaults made for each locale so far, one object per locale. */
const localeDefaults = new Map<string, FormsMessages>();

function defaultsFor(locale: Intl.LocalesArgument): FormsMessages {
  if (locale === undefined) {
    return defaultFormsMessages;
  }
  const key = localeKey(locale);
  let defaults = localeDefaults.get(key);
  if (defaults === undefined) {
    defaults = createDefaultFormsMessages(locale);
    localeDefaults.set(key, defaults);
  }
  return defaults;
}

/**
 * `messages` over the defaults for `locale`: every key the forms need,
 * whichever the caller gave. The defaults themselves, the same object for
 * the same locale, when it gave none, so a renderer memoizing on the result
 * sees no change that is not one.
 */
export function resolveFormsMessages(
  messages: Partial<FormsMessages> | undefined,
  locale?: Intl.LocalesArgument,
): FormsMessages {
  const defaults = defaultsFor(locale);
  return messages === undefined ? defaults : { ...defaults, ...messages };
}
