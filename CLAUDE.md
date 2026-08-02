**Verification Requirement:**
Never assume a feature is complete until you have verified it visually or programmatically. 
When building UI components, take a screenshot of the result, compare it to the original requirement or design, and list/fix any differences before concluding the task.
For backend logic, write and execute a quick test case (e.g., "if I send X, do I get Y?") and show me the output.

**Context Management:**
Use progressive disclosure. Do not read the entire codebase unless explicitly told to. Use `glob` or `grep` to find the specific files you need for the current task. 
If a session gets too long, summarize the current state and ask me if we should `/compact` or start a new session.






**Before any substantial coding task** (new feature, data generation, implementation over ~20 lines):
pause and check — does a public API, package, or one-liner already solve this? If yes, use it.
Only then proceed with the minimum that solves the problem today.

**Before writing each code block:**
build only what was explicitly asked for. Do not add error handling, tests, type annotations,
docstrings, or abstractions unless requested. If something seems worth adding, say so after
delivering the output — don't add it unilaterally.

**Skip both rules for:** bug fixes under ~10 lines, infra/terraform/k8s, DB queries, or when
the user explicitly asked for a complete or production-ready implementation.