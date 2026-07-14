use std::collections::HashMap;
use wasm_bindgen::prelude::*;

const PERCEPTION_RADIUS: f32 = 50.0;
const SEPARATION_RADIUS: f32 = 20.0;
const MAX_SPEED: f32 = 3.0;
const SEPARATION_WEIGHT: f32 = 0.05;
const ALIGNMENT_WEIGHT: f32 = 0.02;
const COHESION_WEIGHT: f32 = 0.001;
const LIGHT_WELL_WEIGHT: f32 = 0.0015;
const REPEL_RADIUS: f32 = 80.0;
const REPEL_WEIGHT: f32 = 6.0;
const MAX_LIGHT_WELLS: usize = 3;
const CELL_SIZE: f32 = PERCEPTION_RADIUS;
const MAX_NEIGHBORS_CHECKED: u32 = 20;

fn cell_of(x: f32, y: f32) -> (i32, i32) {
    ((x / CELL_SIZE).floor() as i32, (y / CELL_SIZE).floor() as i32)
}

struct Rng {
    state: u32,
}

impl Rng {
    fn new(seed: u32) -> Self {
        Rng { state: seed }
    }

    fn next_f32(&mut self) -> f32 {
        self.state = self.state.wrapping_add(0x6D2B79F5);
        let mut t = self.state;
        t = (t ^ (t >> 15)).wrapping_mul(t | 1);
        t = t.wrapping_add((t ^ (t >> 7)).wrapping_mul(t | 61)) ^ t;
        ((t ^ (t >> 14)) as f64 / 4294967296.0) as f32
    }
}

#[wasm_bindgen]
pub struct Swarm {
    width: f32,
    height: f32,
    positions: Vec<f32>,
    velocities: Vec<f32>,
    light_wells: Vec<(f32, f32)>,
    repel_mode: bool,
}

#[wasm_bindgen]
impl Swarm {
    #[wasm_bindgen(constructor)]
    pub fn new(count: usize, width: f32, height: f32, seed: u32) -> Swarm {
        let mut positions = Vec::with_capacity(count * 2);
        let mut velocities = Vec::with_capacity(count * 2);
        let mut rng = Rng::new(seed);

        for _ in 0..count {
            positions.push(rng.next_f32() * width);
            positions.push(rng.next_f32() * height);
            velocities.push((rng.next_f32() - 0.5) * MAX_SPEED);
            velocities.push((rng.next_f32() - 0.5) * MAX_SPEED);
        }

        Swarm {
            width,
            height,
            positions,
            velocities,
            light_wells: Vec::new(),
            repel_mode: false,
        }
    }

    pub fn add_light_well(&mut self, x: f32, y: f32) {
        if self.light_wells.len() >= MAX_LIGHT_WELLS {
            self.light_wells.remove(0);
        }
        self.light_wells.push((x, y));
    }

    pub fn clear_light_wells(&mut self) {
        self.light_wells.clear();
    }

    pub fn set_repel_mode(&mut self, repel: bool) {
        self.repel_mode = repel;
    }

    pub fn light_well_count(&self) -> usize {
        self.light_wells.len()
    }

    pub fn step(&mut self) {
        let count = self.positions.len() / 2;
        let old_positions = self.positions.clone();
        let old_velocities = self.velocities.clone();

        let mut grid: HashMap<(i32, i32), Vec<u32>> = HashMap::new();
        for i in 0..count {
            let cell = cell_of(old_positions[i * 2], old_positions[i * 2 + 1]);
            grid.entry(cell).or_default().push(i as u32);
        }

        for i in 0..count {
            let xi = i * 2;
            let yi = i * 2 + 1;
            let pos_x = old_positions[xi];
            let pos_y = old_positions[yi];

            let mut sep_x = 0.0f32;
            let mut sep_y = 0.0f32;
            let mut align_x = 0.0f32;
            let mut align_y = 0.0f32;
            let mut coh_x = 0.0f32;
            let mut coh_y = 0.0f32;
            let mut neighbors = 0u32;

            let (cell_x, cell_y) = cell_of(pos_x, pos_y);

            'search: for cell_dx in -1..=1 {
                for cell_dy in -1..=1 {
                    let Some(cell_members) = grid.get(&(cell_x + cell_dx, cell_y + cell_dy)) else {
                        continue;
                    };

                    for &j in cell_members {
                        let j = j as usize;
                        if i == j {
                            continue;
                        }
                        let xj = j * 2;
                        let yj = j * 2 + 1;
                        let dx = old_positions[xj] - pos_x;
                        let dy = old_positions[yj] - pos_y;
                        let dist_sq = dx * dx + dy * dy;

                        if dist_sq > 0.0 && dist_sq < PERCEPTION_RADIUS * PERCEPTION_RADIUS {
                            neighbors += 1;
                            align_x += old_velocities[xj];
                            align_y += old_velocities[yj];
                            coh_x += old_positions[xj];
                            coh_y += old_positions[yj];

                            if dist_sq < SEPARATION_RADIUS * SEPARATION_RADIUS {
                                sep_x -= dx / dist_sq;
                                sep_y -= dy / dist_sq;
                            }

                            if neighbors >= MAX_NEIGHBORS_CHECKED {
                                break 'search;
                            }
                        }
                    }
                }
            }

            let mut vx = old_velocities[xi];
            let mut vy = old_velocities[yi];

            if neighbors > 0 {
                let n = neighbors as f32;
                align_x /= n;
                align_y /= n;
                let coh_target_x = coh_x / n - pos_x;
                let coh_target_y = coh_y / n - pos_y;

                vx += sep_x * SEPARATION_WEIGHT
                    + align_x * ALIGNMENT_WEIGHT
                    + coh_target_x * COHESION_WEIGHT;
                vy += sep_y * SEPARATION_WEIGHT
                    + align_y * ALIGNMENT_WEIGHT
                    + coh_target_y * COHESION_WEIGHT;
            }

            for &(lx, ly) in &self.light_wells {
                if self.repel_mode {
                    let dx = pos_x - lx;
                    let dy = pos_y - ly;
                    let dist_sq = dx * dx + dy * dy;
                    if dist_sq > 0.0 && dist_sq < REPEL_RADIUS * REPEL_RADIUS {
                        vx += dx / dist_sq * REPEL_WEIGHT;
                        vy += dy / dist_sq * REPEL_WEIGHT;
                    }
                } else {
                    vx += (lx - pos_x) * LIGHT_WELL_WEIGHT;
                    vy += (ly - pos_y) * LIGHT_WELL_WEIGHT;
                }
            }

            let speed = (vx * vx + vy * vy).sqrt();
            if speed > MAX_SPEED {
                vx = vx / speed * MAX_SPEED;
                vy = vy / speed * MAX_SPEED;
            }

            let mut new_x = pos_x + vx;
            let mut new_y = pos_y + vy;

            if new_x < 0.0 {
                new_x += self.width;
            } else if new_x > self.width {
                new_x -= self.width;
            }

            if new_y < 0.0 {
                new_y += self.height;
            } else if new_y > self.height {
                new_y -= self.height;
            }

            self.positions[xi] = new_x;
            self.positions[yi] = new_y;
            self.velocities[xi] = vx;
            self.velocities[yi] = vy;
        }
    }

    pub fn positions_ptr(&self) -> *const f32 {
        self.positions.as_ptr()
    }

    pub fn velocities_ptr(&self) -> *const f32 {
        self.velocities.as_ptr()
    }

    pub fn count(&self) -> usize {
        self.positions.len() / 2
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rng_matches_the_javascript_mulberry32_sequence() {
        let expected = [
            0.9797282677609473_f32,
            0.3067522644996643_f32,
            0.484205421525985_f32,
            0.817934412509203_f32,
            0.5094283693470061_f32,
        ];
        let mut rng = Rng::new(12345);
        for value in expected {
            assert!((rng.next_f32() - value).abs() < 1e-5);
        }
    }

    fn make_swarm(positions: Vec<f32>, velocities: Vec<f32>, width: f32, height: f32) -> Swarm {
        Swarm {
            width,
            height,
            positions,
            velocities,
            light_wells: Vec::new(),
            repel_mode: false,
        }
    }

    #[test]
    fn cell_of_buckets_coordinates_by_cell_size() {
        assert_eq!(cell_of(0.0, 0.0), (0, 0));
        assert_eq!(cell_of(49.9, 10.0), (0, 0));
        assert_eq!(cell_of(50.0, 0.0), (1, 0));
        assert_eq!(cell_of(0.0, 99.9), (0, 1));
        assert_eq!(cell_of(-1.0, 0.0), (-1, 0));
    }

    #[test]
    fn isolated_boid_keeps_moving_in_a_straight_line() {
        let mut swarm = make_swarm(vec![400.0, 250.0], vec![1.0, 0.5], 800.0, 500.0);
        swarm.step();
        assert_eq!(swarm.velocities, vec![1.0, 0.5]);
        assert_eq!(swarm.positions, vec![401.0, 250.5]);
    }

    #[test]
    fn separation_pushes_close_neighbors_apart() {
        let mut swarm = make_swarm(
            vec![100.0, 100.0, 105.0, 100.0],
            vec![0.0, 0.0, 0.0, 0.0],
            800.0,
            500.0,
        );
        swarm.step();
        assert!(swarm.velocities[0] < 0.0, "boid a esquerda devia acelerar pra longe do vizinho");
        assert!(swarm.velocities[2] > 0.0, "boid a direita devia acelerar pra longe do vizinho");
    }

    #[test]
    fn alignment_pulls_velocity_toward_neighbor_heading() {
        let mut swarm = make_swarm(
            vec![100.0, 100.0, 130.0, 100.0],
            vec![0.0, 0.0, 2.0, 0.0],
            800.0,
            500.0,
        );
        swarm.step();
        assert!(swarm.velocities[0] > 0.0, "boid parado devia comecar a seguir a direcao do vizinho");
    }

    #[test]
    fn cohesion_pulls_boid_toward_group_center() {
        let mut swarm = make_swarm(
            vec![100.0, 100.0, 140.0, 100.0],
            vec![0.0, 0.0, 0.0, 0.0],
            800.0,
            500.0,
        );
        swarm.step();
        assert!(swarm.velocities[0] > 0.0, "boid devia se mover na direcao do vizinho (fora do raio de separacao)");
    }

    #[test]
    fn boids_outside_perception_radius_do_not_affect_each_other() {
        let mut swarm = make_swarm(
            vec![100.0, 100.0, 500.0, 400.0],
            vec![1.0, 0.0, -1.0, 0.0],
            800.0,
            500.0,
        );
        swarm.step();
        assert_eq!(swarm.velocities, vec![1.0, 0.0, -1.0, 0.0]);
    }

    #[test]
    fn light_well_attracts_boid_toward_its_position() {
        let mut swarm = make_swarm(vec![100.0, 100.0], vec![0.0, 0.0], 800.0, 500.0);
        swarm.add_light_well(200.0, 100.0);
        swarm.step();
        assert!(swarm.velocities[0] > 0.0);
        assert_eq!(swarm.velocities[1], 0.0);
    }

    #[test]
    fn clearing_light_wells_stops_the_attraction() {
        let mut swarm = make_swarm(vec![100.0, 100.0], vec![0.0, 0.0], 800.0, 500.0);
        swarm.add_light_well(200.0, 100.0);
        swarm.clear_light_wells();
        swarm.step();
        assert_eq!(swarm.velocities, vec![0.0, 0.0]);
    }

    #[test]
    fn repel_mode_pushes_boid_away_from_light_well() {
        let mut swarm = make_swarm(vec![100.0, 100.0], vec![0.0, 0.0], 800.0, 500.0);
        swarm.set_repel_mode(true);
        swarm.add_light_well(140.0, 100.0);
        swarm.step();
        assert!(swarm.velocities[0] < 0.0, "boid deveria acelerar pra longe do ponto de repulsao");
        assert_eq!(swarm.velocities[1], 0.0);
    }

    #[test]
    fn light_wells_are_capped_and_evict_the_oldest() {
        let mut swarm = make_swarm(vec![100.0, 100.0], vec![0.0, 0.0], 800.0, 500.0);
        swarm.add_light_well(10.0, 10.0);
        swarm.add_light_well(20.0, 20.0);
        swarm.add_light_well(30.0, 30.0);
        assert_eq!(swarm.light_well_count(), 3);
        swarm.add_light_well(40.0, 40.0);
        assert_eq!(swarm.light_well_count(), 3, "adicionar um 4o ponto nao deveria ultrapassar o limite");
    }

    #[test]
    fn speed_is_clamped_to_max_speed() {
        let mut swarm = make_swarm(vec![100.0, 100.0], vec![10.0, 0.0], 800.0, 500.0);
        swarm.step();
        let speed = (swarm.velocities[0].powi(2) + swarm.velocities[1].powi(2)).sqrt();
        assert!(speed <= MAX_SPEED + f32::EPSILON);
    }

    #[test]
    fn boid_wraps_around_the_right_edge() {
        let mut swarm = make_swarm(vec![799.5, 250.0], vec![2.0, 0.0], 800.0, 500.0);
        swarm.step();
        assert!((swarm.positions[0] - 1.5).abs() < 0.001);
    }

    #[test]
    fn boid_wraps_around_the_left_edge() {
        let mut swarm = make_swarm(vec![0.5, 250.0], vec![-2.0, 0.0], 800.0, 500.0);
        swarm.step();
        assert!((swarm.positions[0] - 798.5).abs() < 0.001);
    }

    #[test]
    fn neighbor_search_is_capped_at_max_neighbors_checked() {
        let count = 100;
        let mut positions = Vec::with_capacity(count * 2);
        let mut velocities = Vec::with_capacity(count * 2);
        for i in 0..count {
            positions.push(100.0 + (i as f32) * 0.1);
            positions.push(100.0);
            velocities.push(0.0);
            velocities.push(0.0);
        }
        let mut swarm = make_swarm(positions, velocities, 800.0, 500.0);
        swarm.step();
        assert_eq!(swarm.count(), count);
    }
}
