import { describe, expect, test } from "vitest";

import {
  createDefaultFormsMessages,
  defaultFormsMessages,
  resolveFormsMessages,
  type FormsMessages,
} from "./formsMessages";

/** Every message as text, functions called with sample arguments. */
function rendered(
  messages: FormsMessages,
): Record<keyof FormsMessages, string> {
  return {
    required: messages.required,
    requiredChecked: messages.requiredChecked,
    requiredOn: messages.requiredOn,
    requiredChoice: messages.requiredChoice,
    tooShort: messages.tooShort(3),
    tooLong: messages.tooLong(50),
    patternMismatch: messages.patternMismatch,
    unreadable: messages.unreadable,
    notANumber: messages.notANumber,
    numberGrouping: messages.numberGrouping(",", "."),
    numberTooPrecise: messages.numberTooPrecise,
    rangeUnderflow: messages.rangeUnderflow("10"),
    rangeOverflow: messages.rangeOverflow("€100.00"),
    stepMismatch: messages.stepMismatch("0.05"),
    tooEarly: messages.tooEarly("Mar 1, 2026"),
    tooLate: messages.tooLate("Mar 31, 2026"),
    dateUnavailable: messages.dateUnavailable,
    dateIncomplete: messages.dateIncomplete,
    timeIncomplete: messages.timeIncomplete,
    dateNonexistent: messages.dateNonexistent,
    dateUnreadable: messages.dateUnreadable("03/14/2026"),
    timeUnreadable: messages.timeUnreadable("3:05 PM"),
    dateYearDigits: messages.dateYearDigits,
    timeSkipped: messages.timeSkipped("02:30", "03:30"),
    timeRepeated: messages.timeRepeated("02:30", "GMT+02:00"),
    timeNonexistent: messages.timeNonexistent("02:30"),
    timeAmbiguous: messages.timeAmbiguous("02:30"),
    dateSegmentName: messages.dateSegmentName("dayPeriod"),
    dateSegmentPlaceholder: messages.dateSegmentPlaceholder("year"),
    segmentEmpty: messages.segmentEmpty,
    chooseDate: messages.chooseDate,
    chooseTime: messages.chooseTime,
    chooseDateTime: messages.chooseDateTime,
    chooseDateRange: messages.chooseDateRange,
    pickerNow: messages.pickerNow,
    pickerDone: messages.pickerDone,
    choosePeriod: messages.choosePeriod,
    previousYear: messages.previousYear,
    nextYear: messages.nextYear,
    previousYears: messages.previousYears,
    nextYears: messages.nextYears,
    previousMonth: messages.previousMonth,
    nextMonth: messages.nextMonth,
    chooseMonthYear: messages.chooseMonthYear,
    calendarYears: messages.calendarYears,
    weekColumn: messages.weekColumn,
    weekLabel: messages.weekLabel(11),
    calendarRangeStart: messages.calendarRangeStart,
    calendarRangeEnd: messages.calendarRangeEnd,
    relativeRangeLabel: messages.relativeRangeLabel({
      kind: "last",
      unit: "day",
      count: 7,
      includeToday: true,
    }),
    rangeNextDay: messages.rangeNextDay,
    periodQuarterPrefix: messages.periodQuarterPrefix,
    fiscalYearPrefix: messages.fiscalYearPrefix,
    fiscalPeriodPrefix: messages.fiscalPeriodPrefix,
    periodUnreadable: messages.periodUnreadable("Q3 2026"),
    durationUnreadable: messages.durationUnreadable("1h 30m"),
    durationNegative: messages.durationNegative,
    checkFailed: messages.checkFailed,
    clear: messages.clear,
    showPassword: messages.showPassword,
    increase: messages.increase,
    decrease: messages.decrease,
    rangeStart: messages.rangeStart,
    rangeEnd: messages.rangeEnd,
    rangeSeparator: messages.rangeSeparator,
    rangeFrom: messages.rangeFrom("10"),
    rangeUpTo: messages.rangeUpTo("20"),
    rangeReversed: messages.rangeReversed,
    rangeEmpty: messages.rangeEmpty,
    rangeTooShort: messages.rangeTooShort("5"),
    rangeTooLong: messages.rangeTooLong("50"),
    rangeSpanLabel: messages.rangeSpanLabel("10"),
    amountLabel: messages.amountLabel,
    currencyLabel: messages.currencyLabel,
    currencyRequired: messages.currencyRequired,
    quantityLabel: messages.quantityLabel,
    unitLabel: messages.unitLabel,
    unitRequired: messages.unitRequired,
    maskIncomplete: messages.maskIncomplete,
    ibanInvalid: messages.ibanInvalid,
    cardNumberInvalid: messages.cardNumberInvalid,
    ipv4Invalid: messages.ipv4Invalid,
    invalidEmail: messages.invalidEmail,
    counter: messages.counter(12, 50),
    counterLabel: messages.counterLabel(50),
    charactersLeft: messages.charactersLeft(5),
    charactersOver: messages.charactersOver(3),
    loading: messages.loading,
    emptyValue: messages.emptyValue,
    displayChecked: messages.displayChecked,
    displayUnchecked: messages.displayUnchecked,
    displayOn: messages.displayOn,
    displayOff: messages.displayOff,
    optional: messages.optional,
    fieldHelp: messages.fieldHelp,
    searchPlaceholder: messages.searchPlaceholder,
    showOptions: messages.showOptions,
    noOptions: messages.noOptions,
    resultCount: messages.resultCount(12),
    noMatches: messages.noMatches("par"),
    selectedCount: messages.selectedCount(3),
    typeMore: messages.typeMore(2),
    optionsFailed: messages.optionsFailed,
    retry: messages.retry,
    moreChosen: messages.moreChosen(3),
    moreChosenLabel: messages.moreChosenLabel(3),
    chosenList: messages.chosenList,
    removeChoice: messages.removeChoice("Red"),
    choiceRemoved: messages.choiceRemoved("Red"),
    selectAll: messages.selectAll,
    selectAllLoaded: messages.selectAllLoaded(50),
    createOption: messages.createOption("Teal"),
    createFailed: messages.createFailed("Teal"),
    optionMissing: messages.optionMissing("42"),
    tooManyChoices: messages.tooManyChoices(5),
    tooFewChoices: messages.tooFewChoices(2),
    maxChoicesReached: messages.maxChoicesReached(5),
    tagEntries: messages.tagEntries,
    duplicateTag: messages.duplicateTag("ada@example.com"),
    invalidTags: messages.invalidTags(2, "x@, y@"),
    notValid: messages.notValid,
    available: messages.available,
    chosen: messages.chosen,
    moveSelected: messages.moveSelected("Chosen"),
    moveAll: messages.moveAll("Available"),
    moveUp: messages.moveUp,
    moveDown: messages.moveDown,
    itemsMoved: messages.itemsMoved(2, "Chosen"),
    chooseFiles: messages.chooseFiles(true),
    dropFiles: messages.dropFiles,
    fileHint: messages.fileHint("PDF or PNG", "5 MB"),
    fileKind: messages.fileKind("image"),
    fileTooLarge: messages.fileTooLarge("scan.png", "5 MB"),
    fileTooSmall: messages.fileTooSmall("scan.png", "1 kB"),
    fileEmpty: messages.fileEmpty("scan.png"),
    fileType: messages.fileType("scan.png"),
    tooManyFiles: messages.tooManyFiles(3),
    requiredFile: messages.requiredFile,
    removeFile: messages.removeFile("scan.png"),
    fileRemoved: messages.fileRemoved("scan.png"),
    filesAdded: messages.filesAdded(2),
    fileUploading: messages.fileUploading("40%"),
    fileUploaded: messages.fileUploaded,
    severityLabel: messages.severityLabel("info"),
    severityCount: messages.severityCount("warning", 2),
    messageSummaryTitle: messages.messageSummaryTitle(2),
  };
}

describe("defaultFormsMessages", () => {
  test("holds every key in English", () => {
    expect(rendered(defaultFormsMessages)).toEqual({
      required: "Enter a value",
      requiredChecked: "Check this box to continue",
      requiredOn: "Turn this on to continue",
      requiredChoice: "Choose an option",
      tooShort: "Enter at least 3 characters",
      tooLong: "Enter no more than 50 characters",
      patternMismatch: "Enter a value in the expected format",
      unreadable: "This value can't be read",
      notANumber: "Enter a number",
      numberGrouping: "Use “,” for decimals and “.” between thousands",
      numberTooPrecise: "This number has more digits than can be kept exactly",
      rangeUnderflow: "Enter 10 or more",
      rangeOverflow: "Enter €100.00 or less",
      stepMismatch: "Enter a multiple of 0.05",
      tooEarly: "Enter Mar 1, 2026 or later",
      tooLate: "Enter Mar 31, 2026 or earlier",
      dateUnavailable: "This date isn't available",
      dateIncomplete: "Complete the date",
      timeIncomplete: "Complete the time",
      dateNonexistent: "This date doesn't exist",
      dateUnreadable: "Enter a date such as 03/14/2026",
      timeUnreadable: "Enter a time such as 3:05 PM",
      dateYearDigits: "Enter the year with 2 or 4 digits",
      timeSkipped: "Clocks go forward here: 02:30 is read as 03:30",
      timeRepeated: "02:30 happens twice; read as GMT+02:00",
      timeNonexistent: "02:30 doesn't exist here: clocks go forward",
      timeAmbiguous: "02:30 happens twice here: clocks go back",
      dateSegmentName: "AM/PM",
      dateSegmentPlaceholder: "yyyy",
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
      weekLabel: "Week 11",
      calendarRangeStart: "start of range",
      calendarRangeEnd: "end of range",
      relativeRangeLabel: "Last 7 days",
      rangeNextDay: "+1",
      periodQuarterPrefix: "Q",
      fiscalYearPrefix: "FY",
      fiscalPeriodPrefix: "P",
      periodUnreadable: "Enter a period such as Q3 2026",
      durationUnreadable: "Enter a duration such as 1h 30m",
      durationNegative: "Enter a duration of zero or more",
      checkFailed: "This value could not be checked",
      clear: "Clear",
      showPassword: "Show password",
      increase: "Increase",
      decrease: "Decrease",
      rangeStart: "From",
      rangeEnd: "To",
      rangeSeparator: "–",
      rangeFrom: "from 10",
      rangeUpTo: "up to 20",
      rangeReversed: "The end comes before the start",
      rangeEmpty: "The range is empty",
      rangeTooShort: "The range must span at least 5",
      rangeTooLong: "The range must span no more than 50",
      rangeSpanLabel: "Span: 10",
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
      counter: "12/50",
      counterLabel: "Up to 50 characters",
      charactersLeft: "5 characters left",
      charactersOver: "3 characters too many",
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
      resultCount: "12 results",
      noMatches: "No matches for “par”",
      selectedCount: "3 selected",
      typeMore: "Type at least 2 characters",
      optionsFailed: "Couldn't load the options.",
      retry: "Try again",
      moreChosen: "+3",
      moreChosenLabel: "and 3 more",
      chosenList: "Chosen",
      removeChoice: "Remove Red",
      choiceRemoved: "Red removed",
      selectAll: "Select all",
      selectAllLoaded: "Select all 50 loaded",
      createOption: "Create “Teal”",
      createFailed: "Couldn't create “Teal”",
      optionMissing: "“42” is no longer available",
      tooManyChoices: "Choose no more than 5",
      tooFewChoices: "Choose at least 2",
      maxChoicesReached: "Up to 5 choices",
      tagEntries: "Entries",
      duplicateTag: "“ada@example.com” is already added",
      invalidTags: "2 entries are not valid: x@, y@",
      notValid: "not valid",
      available: "Available",
      chosen: "Chosen",
      moveSelected: "Move selected to Chosen",
      moveAll: "Move all to Available",
      moveUp: "Move up",
      moveDown: "Move down",
      itemsMoved: "2 items moved to Chosen",
      chooseFiles: "Choose files",
      dropFiles: "Drop to add",
      fileHint: "PDF or PNG, up to 5 MB",
      fileKind: "image files",
      fileTooLarge: "“scan.png” is larger than 5 MB",
      fileTooSmall: "“scan.png” is smaller than 1 kB",
      fileEmpty: "“scan.png” is empty",
      fileType: "“scan.png” is not an accepted type",
      tooManyFiles: "Up to 3 files",
      requiredFile: "Choose a file",
      removeFile: "Remove scan.png",
      fileRemoved: "scan.png removed",
      filesAdded: "2 files added",
      fileUploading: "Uploading 40%",
      fileUploaded: "Uploaded",
      severityLabel: "Information",
      severityCount: "2 warnings",
      messageSummaryTitle: "There are 2 problems with this form",
    });
  });

  test("names every kind of relative rule", () => {
    const label = defaultFormsMessages.relativeRangeLabel;
    expect([
      label({ kind: "period", unit: "day", offset: 0 }),
      label({ kind: "period", unit: "day", offset: -1 }),
      label({ kind: "period", unit: "day", offset: 1 }),
      label({ kind: "period", unit: "day", offset: -3 }),
      label({ kind: "period", unit: "week", offset: 0 }),
      label({ kind: "period", unit: "month", offset: -1 }),
      label({ kind: "period", unit: "quarter", offset: 1 }),
      label({ kind: "period", unit: "year", offset: 2 }),
      label({ kind: "period", unit: "year", offset: 0, fiscal: true }),
      label({ kind: "last", unit: "day", count: 7, includeToday: false }),
      label({ kind: "last", unit: "month", count: 1, includeToday: true }),
      label({ kind: "next", unit: "day", count: 7, includeToday: false }),
      label({ kind: "next", unit: "week", count: 2, includeToday: true }),
      label({ kind: "toDate", unit: "month" }),
      label({ kind: "toDate", unit: "year", fiscal: true }),
    ]).toEqual([
      "Today",
      "Yesterday",
      "Tomorrow",
      "3 days ago",
      "This week",
      "Last month",
      "Next quarter",
      "In 2 years",
      "This fiscal year",
      "Last 7 days before today",
      "Last 1 month",
      "Next 7 days",
      "Next 2 weeks from today",
      "Month to date",
      "Fiscal year to date",
    ]);
  });

  test("says one in the singular", () => {
    const messages = defaultFormsMessages;
    expect(messages.tooShort(1)).toBe("Enter at least 1 character");
    expect(messages.charactersLeft(1)).toBe("1 character left");
    expect(messages.charactersOver(1)).toBe("1 character too many");
    expect(messages.resultCount(1)).toBe("1 result");
    expect(messages.messageSummaryTitle(1)).toBe(
      "There is 1 problem with this form",
    );
  });

  test("names every severity, and counts each", () => {
    const messages = defaultFormsMessages;
    expect(
      (["error", "warning", "info", "success"] as const).map((severity) => [
        messages.severityLabel(severity),
        messages.severityCount(severity, 1),
        messages.severityCount(severity, 3),
      ]),
    ).toEqual([
      ["Error", "1 error", "3 errors"],
      ["Warning", "1 warning", "3 warnings"],
      ["Information", "1 note", "3 notes"],
      ["Success", "1 confirmation", "3 confirmations"],
    ]);
  });
});

describe("createDefaultFormsMessages", () => {
  test("prints counts in the locale's digits", () => {
    const german = createDefaultFormsMessages("de-DE");
    expect(german.counter(1200, 5000)).toBe("1.200/5.000");
    expect(german.tooLong(1000)).toBe("Enter no more than 1.000 characters");
    expect(german.resultCount(1200)).toBe("1.200 results");
    expect(german.selectedCount(1200)).toBe("1.200 selected");
    expect(german.maxChoicesReached(1200)).toBe("Up to 1.200 choices");
    expect(createDefaultFormsMessages("en").counter(1200, 5000)).toBe(
      "1,200/5,000",
    );
  });

  test("takes a locale object or a list of locales", () => {
    expect(
      createDefaultFormsMessages(new Intl.Locale("de-DE")).counter(1200, 5000),
    ).toBe("1.200/5.000");
    expect(
      createDefaultFormsMessages(["de-DE", "en"]).counter(1200, 5000),
    ).toBe("1.200/5.000");
  });
});

describe("resolveFormsMessages", () => {
  test("lays a partial set over the defaults", () => {
    const messages = resolveFormsMessages({ required: "Pflichtfeld" });
    expect(messages.required).toBe("Pflichtfeld");
    expect(messages.clear).toBe("Clear");
  });

  test("returns the same defaults for the same locale when nothing is given", () => {
    expect(resolveFormsMessages(undefined)).toBe(defaultFormsMessages);
    expect(resolveFormsMessages(undefined, "de-DE")).toBe(
      resolveFormsMessages(undefined, "de-DE"),
    );
    expect(resolveFormsMessages(undefined, "de-DE").counter(1200, 5000)).toBe(
      "1.200/5.000",
    );
  });

  test("keeps the locale's counts under an override", () => {
    const messages = resolveFormsMessages({ clear: "Leeren" }, "de-DE");
    expect(messages.clear).toBe("Leeren");
    expect(messages.counter(1200, 5000)).toBe("1.200/5.000");
  });
});
