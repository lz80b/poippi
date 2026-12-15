"""Static safety checks for the read-only PoC and Pages artifact boundary."""
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]
APP = (ROOT / "src/app.js").read_text()
SCHEMA = (ROOT / "src/schema-validator.js").read_text()
STORAGE = (ROOT / "src/storage.js").read_text()
HTML = (ROOT / "index.html").read_text()
IGNORE = (ROOT / ".gitignore").read_text()
WORKFLOW = (ROOT / ".github/workflows/pages.yml").read_text()


class SafetyChecks(unittest.TestCase):
    def test_oauth_scope_is_read_only(self):
        self.assertIn("https://www.googleapis.com/auth/spreadsheets.readonly", APP)
        self.assertIn("scope: READ_SCOPE", APP)
        self.assertEqual(APP.count("scope:"), 1)
        self.assertNotIn("WRITE_SCOPE", APP)
        self.assertNotIn("https://www.googleapis.com/auth/drive", APP)

    def test_no_token_or_cell_persistence_or_console_logging(self):
        for forbidden in ("sessionStorage", "console.log", "console.error"):
            with self.subTest(forbidden=forbidden):
                self.assertNotIn(forbidden, APP + SCHEMA)
        self.assertIn("let accessToken = null", APP)
        self.assertNotIn("localStorage", APP + SCHEMA)
        self.assertIn("poippi.spreadsheetId", STORAGE)
        self.assertIn("poippi.googleAccessToken", STORAGE)
        self.assertIn("poippi.googleTokenExpiresAt", STORAGE)
        self.assertIn("poippi.rememberGoogleToken", STORAGE)
        self.assertIn("loadTokenPersistenceEnabled", STORAGE)
        self.assertIn("removeStoredAccessToken", APP)
        self.assertNotIn("prompt: accessToken", APP)
        self.assertIn("requestAccessToken({ prompt: '' })", APP)
        self.assertNotIn("localStorage", APP)

    def test_cell_values_are_only_inserted_as_text(self):
        self.assertIn("td.textContent =", APP)
        self.assertNotIn("innerHTML", APP)

    def test_schema_api_fetches_only_header_rows_and_formula_values(self):
        self.assertIn("values:batchGet", SCHEMA)
        self.assertIn("formulaValue", SCHEMA)
        self.assertNotIn("effectiveValue", SCHEMA)
        self.assertNotIn("formattedValue", SCHEMA)
        self.assertIn("headerParams.set('valueRenderOption', 'FORMATTED_VALUE')", SCHEMA)

    def test_local_config_is_ignored(self):
        self.assertIn("/config.js", IGNORE)

    def test_public_artifact_excludes_docs(self):
        self.assertIn("scripts/build-pages.py", WORKFLOW)
        self.assertIn("npm test", WORKFLOW)
        build = (ROOT / "scripts/build-pages.py").read_text()
        self.assertIn('("index.html", "styles.css", "favicon.svg")', build)
        self.assertIn('copytree("src"', build)
        self.assertIn('copytree("ai", site / "ai")', build)
        self.assertNotIn('with_suffix(".txt")', build)
        self.assertNotIn('copytree("docs"', build)

    def test_schema_controls_replace_manual_range_entry(self):
        self.assertNotIn('id="range"', HTML)
        self.assertIn('id="schema-button"', HTML)
        self.assertIn('id="dashboard-button"', HTML)
        self.assertIn('id="remember-token"', HTML)
        self.assertIn('id="prompt-share"', HTML)
        self.assertIn('id="prompt-return"', HTML)
        self.assertIn('id="prompt-copy-close"', HTML)
        self.assertIn('id="bootstrap-prompt-button"', HTML)
        self.assertIn('id="direct-prompt-button"', HTML)
        self.assertIn('id="full-prompt-button"', HTML)
        self.assertIn('id="writer-prompt-button"', HTML)
        self.assertIn('id="writer-test-copy-confirm"', HTML)
        self.assertIn('id="writer-prompt-status"', HTML)
        self.assertIn('id="prompt-campaign-select"', HTML)
        self.assertIn('id="macrodroid-test-button"', HTML)
        self.assertIn('id="macrodroid-test-status"', HTML)
        self.assertIn('id="macrodroid-link-test"', HTML)
        self.assertIn('href="http://127.0.0.1:8080/absan-test"', HTML)
        self.assertIn('id="macrodroid-location-test"', HTML)
        self.assertIn('id="macrodroid-window-test"', HTML)
        self.assertIn('data-view="schedule"', HTML)
        self.assertIn('id="task-details"', HTML)
        self.assertIn("TASKS_SCHEMA", SCHEMA)
        self.assertIn("open-task", APP)
        self.assertIn("open-home", APP)
        self.assertIn("spreadsheets.readonly", APP)

    def test_static_page_does_not_load_backend(self):
        self.assertIn("type=\"module\" src=\"src/app.js\"", HTML)
        self.assertNotIn("/api/", HTML + APP + SCHEMA)
        self.assertNotIn("innerHTML", HTML + APP + SCHEMA)
        self.assertIn("navigator.share", APP)
        self.assertIn("window.close()", APP)
        self.assertIn("fetch('http://127.0.0.1:8080/absan-test'", APP)
        self.assertIn("mode: 'no-cors'", APP)
        self.assertIn('起動成否は判定できません', APP)
        self.assertIn("location.href = 'http://127.0.0.1:8080/absan-test'", APP)
        self.assertIn("window.open('http://127.0.0.1:8080/absan-test')", APP)
        self.assertIn("https://chatgpt.com/", APP)
        self.assertIn("buildBootstrapPrompt", APP)
        self.assertIn("buildWriterPrompt", APP)
        self.assertIn("loadWriterSources", APP)


if __name__ == "__main__":
    unittest.main(verbosity=2)
