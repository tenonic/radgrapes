// Numbers that tune the game, all in one place.

// Player
export const EYE_HEIGHT = 1.6;            // camera height above the floor
export const PLAYER_RADIUS = 0.4;         // how wide the player is, for bumping into things
export const PLAYER_SPEED = 6;            // meters per second
export const PLAYER_MAX_HEALTH = 100;
export const MOUSE_SENSITIVITY = 0.0022;
export const PICKUP_RANGE = 1.8;          // how close you must be to a dropped gun to equip it
export const MAX_GUNS = 3;                // inventory size

// Station
export const WALL_HEIGHT = 6;

// Robots
export const ROBOT_DAMAGE_SCALE = 0.3;    // robots' guns hurt the player less than the player's guns hurt robots
export const ROBOT_FIRE_SLOWDOWN = 3.5;   // robots fire this many times slower than the player could
export const ROBOT_BULLET_SPEED = 0.45;   // robots' shots fly slower, so the player can dodge them

// Timing (seconds)
export const KO_SECONDS = 2;              // how long "K.O." shows before the countdown
export const COUNTDOWN_SECONDS = 3;       // countdown before the level restarts
export const LEVEL_CLEAR_DELAY = 1.5;     // pause after the last robot falls
export const LEVEL_BANNER_SECONDS = 2.5;  // how long "LEVEL n" shows
export const STAGE_MESSAGE_SECONDS = 1.5; // how long "STAGE n" shows when the doors open
export const WIN_SECONDS = 3;             // how long "YOU WIN" shows before the credits

// Physics for robot parts falling apart
export const GRAVITY = 18;
