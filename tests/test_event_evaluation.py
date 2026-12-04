from tools.evaluate_events import evaluate


def test_matches_each_prediction_once_and_by_direction():
    truth = [{"frame": 100, "direction": "entered"},
             {"frame": 110, "direction": "entered"},
             {"frame": 200, "direction": "exited"}]
    predicted = [{"frame": "102", "direction": "entered"},
                 {"frame": "202", "direction": "entered"},
                 {"frame": "201", "direction": "exited"}]
    result = evaluate(truth, predicted, tolerance=10)
    assert result["matched"] == 2
    assert result["missed"] == 1
    assert result["extra"] == 1
