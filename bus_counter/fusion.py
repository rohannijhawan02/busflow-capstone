from __future__ import annotations

from bus_counter.config import DensityConfig, GeometryConfig
from bus_counter.density import DensityTrackValidator
from bus_counter.schemas import CountDelta, DensityFlowResult, FusionOutput


class DynamicFusionEngine:
    def __init__(self, density_config: DensityConfig, geometry_config: GeometryConfig):
        self._validator = DensityTrackValidator(density_config, geometry_config)
        self._validator_enabled = density_config.validator_enabled

    def reset(self):
        self._validator.reset()

    def update(
        self,
        discrete_delta: CountDelta,
        density_flow: DensityFlowResult,
        density_available: bool = True,
        *, events=None, tracks=None, heatmap=None, frame_index=None,
    ) -> FusionOutput:
        if not density_available:
            self.reset()
            if self._validator_enabled and self._validator.config.validator_mode in ('spatial', 'temporal'):
                raise ValueError('Spatial density validation requires an available density model')
            return FusionOutput(
                delta=discrete_delta,
                mode="discrete_tracking",
                doorway_mass=0.0,
                estimated_people=0.0,
                vertical_flow_pixels=0.0,
                flow_grid=None,
            )

        accepted_ids=None;head_masses={}
        if self._validator_enabled and self._validator.config.validator_mode in ('spatial', 'temporal'):
            validated_discrete,accepted_ids,head_masses=self._validator.validate_spatial(
                discrete_delta,events,tracks,heatmap,frame_index=frame_index)
            mode=('discrete_tracking_density_temporal' if self._validator.config.validator_mode == 'temporal'
                  else 'discrete_tracking_density_supported')
        else:
            validated_discrete = self._validator.validate(discrete_delta, density_flow)
            mode='discrete_tracking_validated' if self._validator_enabled else 'discrete_tracking_density_monitor'
            if events is not None:
                accepted_ids=tuple(track_id for track_id,_ in events) if validated_discrete==discrete_delta else ()

        return FusionOutput(
            delta=validated_discrete,
            mode=mode,
            doorway_mass=density_flow.doorway_mass,
            estimated_people=density_flow.estimated_people,
            vertical_flow_pixels=density_flow.vertical_flow_pixels,
            flow_grid=density_flow.flow_grid,
            visible_people=density_flow.visible_people,
            inward_flow_pixels=density_flow.inward_flow_pixels,
            density_inflow=density_flow.density_inflow,
            density_outflow=density_flow.density_outflow,
            flow_available=density_flow.flow_available,
            density_entered_estimate=density_flow.density_entered_estimate,
            density_exited_estimate=density_flow.density_exited_estimate,
            accepted_event_ids=accepted_ids,
            event_head_masses=head_masses,
            event_supported_observations={tid: self._validator.supported_observations.get(tid, 0)
                                          for tid, _ in (events or [])},
        )
