import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parent.parent


class PublicPrivateWebsiteBoundaryTests(unittest.TestCase):
    def test_public_site_does_not_load_private_dashboard_script(self):
        html = (ROOT / "index.html").read_text(encoding="utf-8")
        self.assertIn('src="public-site.js?', html)
        self.assertNotIn('src="app.js?', html)

    def test_public_script_has_no_private_control_routes(self):
        script = (ROOT / "public-site.js").read_text(encoding="utf-8")
        for route in ("/api/snapshot", "/api/cycle", "/api/autonomy"):
            self.assertNotIn(route, script)
        self.assertIn("/api/city/ask", script)

    def test_private_dashboard_script_keeps_private_routes_separate(self):
        script = (ROOT / "app.js").read_text(encoding="utf-8")
        self.assertIn("/api/snapshot", script)
        self.assertIn("/api/cycle", script)
        self.assertIn("/api/autonomy", script)

    def test_public_world_uses_only_sanitised_snapshot(self):
        script = (ROOT / "world.js").read_text(encoding="utf-8")
        self.assertIn("/api/public-snapshot", script)
        self.assertNotIn("/api/snapshot", script)
        self.assertNotIn("gregors-imac.tailb68eff.ts.net", script)

    def test_public_pages_do_not_link_to_old_honor_host(self):
        html = (ROOT / "index.html").read_text(encoding="utf-8")
        self.assertNotIn("tailscale-termux.tailb68eff.ts.net", html)


if __name__ == "__main__":
    unittest.main()
