---
"@gridkitjs/forms-dom": patch
---

Enter in a date or time segment submits its form in Chromium. Before, the segments cancelled the line break's `beforeinput` Chromium fires for Enter, which kept the form from submitting; they now let it through, as a text field does.
