---
name: Canadian location lookup
description: Non-obvious behavior of NRCan geographical-name search.
---
NRCan's geographical-name endpoint may silently ignore unsupported query parameters instead of rejecting them. In particular, a `name` parameter did not constrain results; `q` did. Search results may include historical or non-populated features unless filtered.

Its `q` search matches complete words by default, not typed prefixes. Autocomplete needs a trailing wildcard: a partial name such as `Calg` can otherwise return no results even though the full city name exists.

**Why:** A valid HTTP response initially contained unrelated communities, which would produce incorrect shopping-location choices if accepted without inspection.

**How to apply:** Verify sample returned locations and their category before trusting changes to geographical search. Preserve server-side selection validation and do not fabricate distances or availability for synthetic products.
