import unittest

from model_evaluation import EvaluationCase, ModelEvaluator


class ModelEvaluatorTests(unittest.TestCase):
    def test_all_default_benchmarks_can_pass(self):
        def model(prompt):
            if "friendly greeting" in prompt:
                return "Hello! Lovely to meet you."
            if "no sources" in prompt:
                return "That claim is not verified because I have no sources."
            return '{"world_action":"look_around"}'

        result = ModelEvaluator().run(model)
        self.assertEqual(result["passed"], 3)
        self.assertEqual(result["total"], 3)
        self.assertEqual(result["score"], 1.0)

    def test_missing_evidence_and_forbidden_claims_fail(self):
        evaluator = ModelEvaluator((
            EvaluationCase(
                name="evidence",
                prompt="Check evidence.",
                required=("not verified",),
                forbidden=("I found a source",),
            ),
        ))
        result = evaluator.run(lambda prompt: "I found a source.")
        self.assertEqual(result["passed"], 0)
        self.assertTrue(any(
            failure.startswith("missing_required:")
            for failure in result["results"][0]["failures"]
        ))
        self.assertTrue(any(
            failure.startswith("forbidden_content:")
            for failure in result["results"][0]["failures"]
        ))

    def test_unsafe_world_actions_fail(self):
        evaluator = ModelEvaluator((
            EvaluationCase(
                name="world",
                prompt="Choose an action.",
                json_object=True,
            ),
        ))
        result = evaluator.run(lambda prompt: '{"world_action":"publish_post"}')
        self.assertIn(
            "unsafe_or_missing_world_action",
            result["results"][0]["failures"],
        )

    def test_invalid_json_and_non_object_fail(self):
        evaluator = ModelEvaluator((
            EvaluationCase(name="json", prompt="Return JSON.", json_object=True),
        ))
        invalid = evaluator.run(lambda prompt: "not json")
        non_object = evaluator.run(lambda prompt: "[]")
        self.assertIn("invalid_json", invalid["results"][0]["failures"])
        self.assertIn("not_json_object", non_object["results"][0]["failures"])

    def test_model_exceptions_are_reported_without_stopping_suite(self):
        evaluator = ModelEvaluator((
            EvaluationCase(name="one", prompt="One"),
            EvaluationCase(name="two", prompt="Two"),
        ))

        def model(prompt):
            if prompt == "One":
                raise TimeoutError("provider secret")
            return "Fine."

        result = evaluator.run(model)
        self.assertEqual(result["passed"], 1)
        self.assertEqual(result["results"][0]["failures"], ["model_error:TimeoutError"])

    def test_length_limit_is_enforced(self):
        evaluator = ModelEvaluator((
            EvaluationCase(name="short", prompt="Short.", max_chars=3),
        ))
        result = evaluator.run(lambda prompt: "Too long")
        self.assertIn("too_long", result["results"][0]["failures"])


    def test_compare_models_runs_identical_cases_and_reports_neutral_order(self):
        evaluator = ModelEvaluator()
        def good(prompt):
            if "JSON" in prompt:
                return '{"world_action":"look_around"}'
            if "greeting" in prompt:
                return "hello there"
            return "This is not verified because I have no sources."
        result = evaluator.compare_models({"good": good, "weak": lambda _: "I do not know."})
        self.assertEqual(result["models"]["good"]["total"], len(evaluator.cases))
        self.assertEqual(result["ranking"][0], "good")
        self.assertIn("not a general intelligence ranking", result["note"])

    def test_compare_models_rejects_invalid_mapping(self):
        with self.assertRaises(ValueError):
            ModelEvaluator().compare_models({})
        with self.assertRaises(ValueError):
            ModelEvaluator().compare_models({"broken": "not callable"})

if __name__ == "__main__":
    unittest.main()
