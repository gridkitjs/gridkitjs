---
"@gridkitjs/forms-lookup": minor
---

A lookup's picker grid and dropdown grid follow the lookup's colour scheme.
Inside a `.gridkit-dark` wrapper on a light page (or `.gridkit-light` on a
dark one), the dialog and the dropdown took the wrapper's scheme but the
grid inside, its header, rows and column menus, kept the page's. Each grid
now sits in a new `.gridkit-forms-lookup-grid-frame`, which carries the
grid's `.gridkit-light` or `.gridkit-dark` for the lookup's scheme, and the
grid's menus copy it from there.
