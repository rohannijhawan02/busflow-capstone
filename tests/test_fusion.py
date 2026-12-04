import unittest

from bus_counter.config import DensityConfig, GeometryConfig
from bus_counter.fusion import DynamicFusionEngine
from bus_counter.schemas import CountDelta, DensityFlowResult


class DynamicFusionEngineTest(unittest.TestCase):
    def test_uses_discrete_tracking_when_not_congested(self):
        engine = DynamicFusionEngine(DensityConfig(congestion_people_threshold=3.0), GeometryConfig())

        output = engine.update(
            CountDelta(entered=1),
            DensityFlowResult(
                doorway_mass=100.0,
                estimated_people=0.2,
                vertical_flow_pixels=-20.0,
                congested=False,
            ),
        )

        self.assertEqual(output.mode, "discrete_tracking_density_monitor")
        self.assertEqual(output.delta.entered, 1)

    def test_validates_discrete_tracking_when_congested(self):
        engine = DynamicFusionEngine(
            DensityConfig(
                congestion_people_threshold=3.0,
                min_flow_pixels=1.0,
                flow_pixels_per_person=10.0,
            ),
            GeometryConfig(),
        )

        output = engine.update(
            CountDelta(entered=1),
            DensityFlowResult(
                doorway_mass=4000.0,
                estimated_people=4.0,
                vertical_flow_pixels=-10.0,
                congested=True,
            ),
        )

        self.assertEqual(output.mode, "discrete_tracking_density_monitor")
        self.assertEqual(output.delta.entered, 1)


    def test_rejects_discrete_count_when_density_signal_disagrees(self):
        engine = DynamicFusionEngine(
            DensityConfig(
                congestion_people_threshold=5.0,
                validator_enabled=True,
                validator_min_people=0.2,
                validator_min_flow_pixels=0.3,
                validator_directional_flow_pixels=0.5,
            ),
            GeometryConfig(),
        )

        output = engine.update(
            CountDelta(entered=1),
            DensityFlowResult(
                doorway_mass=1200.0,
                estimated_people=1.4,
                vertical_flow_pixels=3.0,
                congested=False,
            ),
        )

        self.assertEqual(output.mode, "discrete_tracking_validated")
        self.assertEqual(output.delta.entered, 0)
        self.assertEqual(output.delta.exited, 0)

    def test_uses_raw_discrete_tracking_when_density_unavailable(self):
        engine = DynamicFusionEngine(DensityConfig(congestion_people_threshold=3.0), GeometryConfig())
        output = engine.update(
            CountDelta(entered=1),
            DensityFlowResult(
                doorway_mass=0.0,
                estimated_people=0.0,
                vertical_flow_pixels=0.0,
                congested=False,
            ),
            density_available=False,
        )
        self.assertEqual(output.mode, "discrete_tracking")
        self.assertEqual(output.delta.entered, 1)

    def test_vertical_density_flow_does_not_veto_horizontal_gate(self):
        engine = DynamicFusionEngine(
            DensityConfig(validator_enabled=True, validator_directional_flow_pixels=0.5),
            GeometryConfig(interior_side="right"),
        )
        output = engine.update(
            CountDelta(entered=1),
            DensityFlowResult(1.0, 1.0, 5.0, False),
        )
        self.assertEqual(output.delta.entered, 1)

    def test_validates_discrete_count_when_density_agrees_interior_below(self):
        """Regression: the validator previously hardcoded interior_side=above,
        rejecting all valid entries when interior_side=below."""
        engine = DynamicFusionEngine(
            DensityConfig(
                congestion_people_threshold=5.0,
                validator_enabled=True,
                validator_min_people=0.2,
                validator_min_flow_pixels=0.3,
                validator_directional_flow_pixels=0.5,
            ),
            GeometryConfig(interior_side="below"),
        )

        output = engine.update(
            CountDelta(entered=1),
            DensityFlowResult(
                doorway_mass=1200.0,
                estimated_people=1.4,
                vertical_flow_pixels=3.0,  # Downward flow = entry when interior is below
                congested=False,
            ),
        )

        self.assertEqual(output.mode, "discrete_tracking_validated")
        self.assertEqual(output.delta.entered, 1)
        self.assertEqual(output.delta.exited, 0)


if __name__ == "__main__":
    unittest.main()
