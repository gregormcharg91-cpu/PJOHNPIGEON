import unittest

from model_adapter import CallableModelAdapter, comparison_callables


class ModelAdapterTests(unittest.TestCase):
    def test_wraps_callable(self):
        adapter = CallableModelAdapter("mock", lambda prompt: "reply:" + prompt)
        self.assertEqual(adapter.generate("hello"), "reply:hello")

    def test_comparison_requires_unique_names(self):
        adapters = [
            CallableModelAdapter("one", lambda _: "a"),
            CallableModelAdapter("one", lambda _: "b"),
        ]
        with self.assertRaises(ValueError):
            comparison_callables(adapters)

    def test_empty_name_is_rejected(self):
        with self.assertRaises(ValueError):
            comparison_callables([CallableModelAdapter(" ", lambda _: "x")])


if __name__ == "__main__":
    unittest.main()
