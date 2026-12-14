# ABSA'n Link v1 (read-only navigation)

The application accepts only screen-navigation links. These URLs never request spreadsheet writes:

```text
<APP_BASE_URL>#absa=1&action=open-campaign&campaign_id=<URL-encoded-id>
<APP_BASE_URL>#absa=1&action=open-task&task_id=<URL-encoded-id>
<APP_BASE_URL>#absa=1&action=open-home
```

- Offer a Link only when it helps the user move to the relevant campaign, task, or home view.
- IDs are the only record values permitted in these fragments. Never include spreadsheet IDs, spreadsheet values, tokens, free-text instructions, or write operations.
- The app removes the fragment after parsing and navigates directly when the data is already loaded. Otherwise, it retains the requested ID in memory and resolves it after authorization and read-only loading.
- `open-task` requires a matching record in the optional Tasks tab. Missing IDs are reported without changing the workbook.
- Unsupported versions, actions, extra fields, and write requests must not be invented as valid links.
- Full protocol: [repository ABSA'n protocol](https://github.com/lz80b/poippi/blob/main/docs/ABSA_PROTOCOL.md).
