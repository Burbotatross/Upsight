---
name: Managed auth provisioning
description: Imported project names can remain stale during initial Clerk provisioning.
---
Replit-managed Clerk setup can reject an imported project name ending in `.zip` as a URL. Changing the visible title may not reach provisioning until the project is closed and reopened.

**Why:** Provisioning continued receiving the old archive title after a visible rename; reopening the renamed project resolved it without code or credential changes.

**How to apply:** If initial provisioning reports an invalid archive-style application name, ask for a normal project title and a reopened editor before retrying. Do not change providers or invent keys to work around it.
