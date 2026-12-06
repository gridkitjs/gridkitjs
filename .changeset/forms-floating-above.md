---
"@gridkitjs/theme-tailwind": minor
"@gridkitjs/theme-css": minor
---

`forms.css` has a second look for a floating label: under the class
`gridkit-forms-floating-above`, on a field or on any element around it
(`<html>`, a form, a section), a raised label sits above the control, where
a top label sits, in line with its inline start and at the same size as a
label raised onto the border, instead of on its top border. The field keeps
the room above the control at all times, so rising moves nothing else; at
rest the label lies inside the control as before. Without the class a
raised label still sits on the border.
