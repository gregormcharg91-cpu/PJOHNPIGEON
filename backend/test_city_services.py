import unittest

from city_services import CityIntelligence


class CityIntelligenceTests(unittest.TestCase):
    def test_traffic_defaults_to_official_links_without_claiming_live_status(self):
        result = CityIntelligence().answer("How busy is the M8?")
        self.assertEqual(result["status"], "not_configured")
        self.assertIn("won't guess", result["summary"])
        self.assertTrue(any("traffic.gov.scot/traffic-cameras" in x["url"] for x in result["sources"]))

    def test_traffic_provider_returns_attributed_summary(self):
        provider = lambda question: {
            "summary": "Slow traffic reported on the route.",
            "updated_at": "2027-01-01T01:00:00Z",
            "sources": [{"title": "Traffic provider", "url": "https://example.org/traffic"}],
        }
        result = CityIntelligence(traffic_provider=provider).answer("Traffic on M8?")
        self.assertEqual(result["status"], "live")
        self.assertEqual(result["updated_at"], "2027-01-01T01:00:00Z")

    def test_news_and_transit_use_relevant_sources(self):
        city = CityIntelligence()
        news = city.answer("What's the latest news?")
        transit = city.answer("Is the Glasgow Subway running?")
        self.assertEqual(news["category"], "news")
        self.assertTrue(any("bbc.co.uk" in x["url"] for x in news["sources"]))
        self.assertEqual(transit["category"], "transit")
        self.assertTrue(any("spt.co.uk" in x["url"] for x in transit["sources"]))

    def test_bad_input_is_rejected(self):
        city = CityIntelligence()
        with self.assertRaises(ValueError):
            city.answer(" ")
        with self.assertRaises(ValueError):
            city.answer("x" * 501)

    def test_failed_provider_does_not_leak_exception(self):
        def broken(_):
            raise RuntimeError("private token secret")
        result = CityIntelligence(traffic_provider=broken).answer("road camera")
        self.assertEqual(result["status"], "not_configured")
        self.assertNotIn("private token", result["summary"])


if __name__ == "__main__":
    unittest.main()
