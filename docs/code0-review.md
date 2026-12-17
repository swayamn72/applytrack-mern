# ApplyTrack development log

I asked Code0 in VS Code to trace a dashboard search, explain pagination, review the application tests and compare the form with the API. Code0 reviewed the working tree and suggested ways to test its findings. I used Codex separately to implement the changes and verify them against the app.

## Dashboard search

**How Code0 helped.** It traced the search from [DashboardPage](../client/src/pages/DashboardPage.jsx) to the [MongoDB query](../server/src/controllers/applicationController.js). The 300 ms debounce delays a new request, but an older request can still finish last. Code0 suggested reversing the order of two responses.

**Independent check.** I held the response for `a`, let `ab` finish, then released `a`. The table switched from Abacus back to Acme. I also searched for `(labs` with two accounts in a temporary database. Only the signed-in user's matching row appeared. The stats request carried no filter, so the total still included both of that user's applications.

**Outcome.** The dashboard ignores results and errors from an earlier request once the query changes. The [regression test](../client/src/test/DashboardPage.test.jsx) failed before the fix and now keeps Abacus visible.

## Pagination

**How Code0 helped.** It explained why the controller reads numeric values from `matchedData` and spotted a separate problem. Changing the status of the only match on the last page could hide both the results and the navigation buttons.

**Independent check.** For `?page=2`, I saw `"2"` in `req.query` and `2` in the validated data. With four records, `?limit=2&page=3` returned an empty list with `page: 3` and `pages: 2`. I then filtered 11 applications by Applied and moved the only row on page two to Interviewing. The dashboard incorrectly reported no matches.

**Outcome.** I kept the [API response](../server/tests/applications.test.js) intact. The dashboard now requests the last available page and preserves the filter. Moving or deleting the last row on page two brought back all ten remaining matches on page one.

## Partial updates

**How Code0 helped.** Its review of the `PATCH` tests found that the form checked the order of two dates while the API validated each date separately. A partial update can supply just one date.

**Independent check.** I saved an application dated December 10, 2026, then changed only its follow-up to December 1. The API returned `200`. I also tried moving the application date past an existing follow-up. After the fix, both requests returned `400` with a `followUpDate` error. A fresh `GET` confirmed that neither date had changed.

**Outcome.** The [Mongoose model](../server/src/models/Application.js) checks the two dates together before saving. A follow-up can be on the application date or later. Clearing the optional date still works.

## Follow-up reminders

**How Code0 helped.** Code0's edge-case checklist prompted checks at the time and size limits. Its review also identified a missing case for wishlist applications with a reminder.

**Independent check.** I froze the clock and tested server-local midnight, exactly seven days from the request and one millisecond outside each boundary. I added a wishlist entry, an undated entry, closed applications and a second user's reminder. I also submitted six eligible reminders out of order.

**Outcome.** Both boundaries were inclusive. Dated wishlist entries appeared, while offers, rejections, undated entries and the other user's reminder stayed out. The [stats tests](../server/tests/applications.test.js) now check those rules and the five earliest reminders in date order. The query already behaved as intended.

## Job links

**How Code0 helped.** After I restricted the API to HTTP and HTTPS, Code0 found three inputs the form still accepted and the API rejected. It suggested running the same examples through both validators.

**Independent check.** I reproduced the mismatch for `http://localhost:3000/job`, `https://example` and a path containing a space. Code0 reported a 2,083-character limit. I tried three lengths with validator.js 13.15.35. Both checks accepted 2,083 and 2,084 characters and rejected 2,085.

**Outcome.** The [form](../client/src/utils/validation.js) and [API](../server/src/validators/applicationValidators.js) now use the same URL validator and protocol list. Both suites run [ten shared examples](../tests/fixtures/job-urls.json), including an empty link, an encoded space and an FTP link.

## Verification

The [test commands](../README.md#testing) cover the API and React components. I also ran the built client in jsdom against a local Express server and a disposable MongoDB 7 database. That check exercised login, overlapping searches, filtered pagination and the corrected form submission.
