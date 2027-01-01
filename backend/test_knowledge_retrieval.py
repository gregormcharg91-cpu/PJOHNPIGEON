import unittest

from knowledge_retrieval import KnowledgeRetriever


class KnowledgeRetrieverTests(unittest.TestCase):
    def setUp(self):
        self.records = [
            {"topic": "Glasgow transport", "summary": "The Glasgow Subway serves the city centre and west end.", "sources": ["https://example.org/subway"], "reviewed_at": "2027-01-01"},
            {"topic": "Pigeon biology", "summary": "Wood pigeons are large birds that feed on seeds and leaves.", "sources": ["https://example.org/pigeons"], "reviewed_at": "2027-01-01"},
            {"topic": "Glasgow history", "summary": "George Square is a civic space beside Glasgow City Chambers.", "sources": ["https://example.org/history"], "reviewed_at": "2027-01-01"},
        ]
        self.retriever = KnowledgeRetriever()

    def test_retrieves_relevant_note_first(self):
        result = self.retriever.retrieve("How do I use the Glasgow Subway?", self.records)
        self.assertTrue(result)
        self.assertEqual(result[0]["topic"], "Glasgow transport")

    def test_empty_and_unrelated_queries_do_not_return_random_notes(self):
        self.assertEqual(self.retriever.retrieve("the and what", self.records), [])
        self.assertEqual(self.retriever.retrieve("quantum telescope", self.records), [])

    def test_result_count_and_context_are_bounded(self):
        result = self.retriever.retrieve("Glasgow", self.records, top_k=99, max_chars=200)
        self.assertLessEqual(len(result), 10)
        self.assertLessEqual(sum(len(x["topic"]) + len(x["summary"]) for x in result), 200)

    def test_optional_embedder_can_rank_semantic_match(self):
        def embed(text):
            text = text.casefold()
            if "pigeon" in text or "wood bird" in text:
                return [1.0, 0.0]
            return [0.0, 1.0]
        result = KnowledgeRetriever(embed).retrieve("wood bird", self.records)
        self.assertEqual(result[0]["topic"], "Pigeon biology")

    def test_embedder_failure_falls_back_to_lexical(self):
        def broken(_):
            raise RuntimeError("offline")
        result = KnowledgeRetriever(broken).retrieve("George Square Glasgow", self.records)
        self.assertEqual(result[0]["topic"], "Glasgow history")


if __name__ == "__main__":
    unittest.main()
