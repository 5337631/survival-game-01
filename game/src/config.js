// Emberfall Vale — tuning constants. One place for every number that shapes
// how the valley plays: world size, the day-night rhythm, gather yields,
// crafting costs, wolf behaviour and the forager's body (health, hunger).
export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;

export const WORLD_WIDTH = 2600;
export const WORLD_HEIGHT = 1900;

export const DAY_LENGTH = 150; // seconds per full day; day 0.00-0.45, dusk, night 0.55-0.95, dawn
export const DAY_END = 0.45;
export const DUSK_END = 0.55;
export const NIGHT_END = 0.95;

export const PLAYER_RADIUS = 16;
export const PLAYER_SPEED = 205;
export const REACH = 96; // axe / hand reach in world pixels
export const GATHER_RADIUS = 78;

export const TREE_HITS = 3;
export const ROCK_HITS = 3;
export const WOLF_HITS = 3;
export const WOOD_PER_TREE = 3;
export const STONE_PER_ROCK = 2;
export const BERRIES_PER_BUSH = 3;
export const FIBER_PER_TUFT = 2;

export const HUNGER_DRAIN_PER_SECOND = 0.55; // ~3 minutes from full to empty
export const HUNGER_STARVE_DAMAGE = 2.5; // hp per second while starving
export const BERRY_HUNGER = 12;
export const COOKED_HUNGER = 30;
export const COOKED_HEAL = 5;
export const FIRE_HEAL_PER_SECOND = 1.2; // standing close to a lit campfire
export const SHELTER_HEAL_PER_SECOND = 2.0;

export const WOLF_SPEED = 132;
export const WOLF_FLEE_SPEED = 190;
export const WOLF_BITE_DAMAGE = 9;
export const WOLF_BITE_COOLDOWN = 1.1;
export const FIRE_SCARE_RADIUS = 190; // wolves will not enter a campfire's glow
export const TORCH_SCARE_RADIUS = 110;
export const CAMPFIRE_LIGHT_RADIUS = 230;
export const TORCH_LIGHT_RADIUS = 150;
export const WOLF_SPAWN_PER_NIGHT = 2;

export const RECIPES = {
  campfire: { name: 'Campfire', wood: 8, stone: 4, fiber: 0, berries: 0, blurb: 'Light, warmth and cooking. Wolves fear its glow.' },
  torch: { name: 'Pine Torch', wood: 2, stone: 0, fiber: 1, berries: 0, blurb: 'A hand-held flame. Pushes wolves back at night.' },
  shelter: { name: 'Lean-to Shelter', wood: 12, stone: 0, fiber: 6, berries: 0, blurb: 'Rest under cover: health returns faster.' },
  wall: { name: 'Log Wall', wood: 6, stone: 0, fiber: 0, berries: 0, blurb: 'A stout barrier. Wolves must walk around it.' },
  cooked: { name: 'Cooked Berries', wood: 0, stone: 0, fiber: 0, berries: 3, blurb: 'Roast berries at a campfire. Fills the belly.' },
};
export const RECIPE_ORDER = ['campfire', 'torch', 'shelter', 'wall', 'cooked'];

export const HOTBAR = [
  { id: 'axe', label: 'Axe', hint: 'Click: chop / mine / fight' },
  { id: 'torch', label: 'Torch', hint: 'Click: light the dark' },
  { id: 'berry', label: 'Eat Berry', hint: 'Click or press 3: eat' },
  { id: 'fire', label: 'Campfire', hint: 'Click: place (8 wood, 4 stone)' },
];

export const SEED_DEFAULT = 20261130;
