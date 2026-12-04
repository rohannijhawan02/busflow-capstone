import unittest

from main import (
    CounterConfig,
    DoorCounter,
    crossing_is_on_boundary_segment,
    side_of_boundary,
)


class CounterLogicTest(unittest.TestCase):
    def test_horizontal_boundary_sides_match_image_direction(self) -> None:
        start = (0, 100)
        end = (200, 100)

        self.assertEqual(side_of_boundary((50, 50), start, end, deadzone=5), -1)
        self.assertEqual(side_of_boundary((50, 150), start, end, deadzone=5), 1)
        self.assertEqual(side_of_boundary((50, 102), start, end, deadzone=5), 0)

    def test_counts_entry_once_until_track_rearms(self) -> None:
        config = CounterConfig(
            boundary_start=(0, 100),
            boundary_end=(200, 100),
            entry_direction="down",
            deadzone_px=0,
            rearm_distance_px=30,
            min_track_frames=1,
        )
        counter = DoorCounter(config)
        frame_shape = (200, 200, 3)

        counter.update([(1, (40, 40, 80, 80), (60, 60))], frame_shape)
        counter.update([(1, (40, 120, 80, 160), (60, 140))], frame_shape)
        counter.update([(1, (40, 130, 80, 170), (60, 150))], frame_shape)

        self.assertEqual(counter.entry_count, 1)
        self.assertEqual(counter.exit_count, 0)
        self.assertEqual(counter.total_inside, 1)

    def test_flip_direction_counts_same_crossing_as_exit(self) -> None:
        config = CounterConfig(
            boundary_start=(0, 100),
            boundary_end=(200, 100),
            entry_direction="up",
            deadzone_px=0,
            min_track_frames=1,
        )
        counter = DoorCounter(config)
        frame_shape = (200, 200, 3)

        counter.update([(1, (40, 40, 80, 80), (60, 60))], frame_shape)
        counter.update([(1, (40, 120, 80, 160), (60, 140))], frame_shape)

        self.assertEqual(counter.entry_count, 0)
        self.assertEqual(counter.exit_count, 1)
        self.assertEqual(counter.total_inside, 0)

    def test_ignores_crossing_outside_drawn_door_segment(self) -> None:
        config = CounterConfig(
            boundary_start=(50, 100),
            boundary_end=(150, 100),
            entry_direction="down",
            deadzone_px=0,
            boundary_margin_px=5,
            min_track_frames=1,
        )
        counter = DoorCounter(config)
        frame_shape = (200, 220, 3)

        counter.update([(1, (170, 40, 210, 80), (190, 60))], frame_shape)
        counter.update([(1, (170, 120, 210, 160), (190, 140))], frame_shape)

        self.assertEqual(counter.entry_count, 0)
        self.assertEqual(counter.exit_count, 0)

    def test_accepts_crossing_inside_drawn_door_segment(self) -> None:
        self.assertTrue(
            crossing_is_on_boundary_segment(
                (100, 60),
                (100, 140),
                (50, 100),
                (150, 100),
                margin=5,
            )
        )


if __name__ == "__main__":
    unittest.main()
