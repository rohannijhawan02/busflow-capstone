import numpy as np
import pytest

from bus_counter.config import DensityConfig, GeometryConfig
from bus_counter.density import DensityFlowEstimator


def test_rotated_density_zone_uses_polygon_not_bounding_rectangle():
    geometry = GeometryConfig(zone_x1=60, zone_y1=70, zone_x2=100,
                              zone_y2=90, zone_angle=90)
    density = np.zeros((160,160),dtype=np.float32)
    density[65,80] = 1  # Inside the rotated zone, outside the old slice.
    density[80,65] = 2  # Outside the rotated zone, inside the old slice.
    result = DensityFlowEstimator(geometry,DensityConfig()).update(density)
    assert result.estimated_people == 1
    assert result.visible_people == 3
    assert not result.flow_available


def test_changing_density_on_static_rgb_does_not_imply_movement():
    geometry = GeometryConfig(zone_x1=20,zone_y1=20,zone_x2=140,zone_y2=140)
    estimator = DensityFlowEstimator(geometry,DensityConfig())
    rgb = np.random.default_rng(42).integers(0,256,(160,160,3),dtype=np.uint8)
    first = np.zeros((160,160),dtype=np.float32)
    second = first.copy()
    first[80,80] = 1
    second[70,80] = 2
    estimator.update(first,rgb)
    result = estimator.update(second,rgb)
    assert result.flow_available
    assert abs(result.inward_flow_pixels) < .001
    assert result.density_inflow < .001
    assert result.density_outflow < .001


@pytest.mark.parametrize('side,angle', [('above',0),('below',30),('left',0),('right',90)])
def test_density_flux_integrates_one_person_crossing_in_both_directions(side,angle):
    geometry = GeometryConfig(zone_x1=40,zone_y1=40,zone_x2=120,zone_y2=120,
                              interior_side=side,zone_angle=angle)
    estimator = DensityFlowEstimator(geometry,DensityConfig())
    normal,tangent,half_length = estimator._gate_axes()
    yy,xx = np.mgrid[:160,:160]
    for direction in (1,-1):
        flow=np.zeros((160,160,2),dtype=np.float32)
        flow[...] = normal * direction * 2
        entered=exited=0
        for offset in range(-35,36,2):
            center=np.array([80,80]) + normal * offset
            density=np.exp(-((xx-center[0])**2+(yy-center[1])**2)/(2*5**2)).astype(np.float32)
            density/=density.sum()
            inc,out=estimator._gate_flux(density,flow,normal,tangent,half_length)
            entered+=inc
            exited+=out
        assert (entered if direction==1 else exited) == pytest.approx(1,abs=.02)
        assert (exited if direction==1 else entered) < 1e-6
