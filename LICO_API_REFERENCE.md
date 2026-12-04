> THIS FILE IS MADE WITH AI. I REVIEWED IT ONCE BUT IT SOUNDS A BIT WEIRD. PLEASE FORGIVE ME.

# LICO-16 API Reference

LICO-16 is a browser-based fantasy console that runs Lua code. It exposes drawing,
input, asset loading, and sound APIs through the global `lico` table.

## Contents

1. [Console and Cartridge Basics](#console-and-cartridge-basics)
2. [Lifecycle API](#lifecycle-api)
3. [Canvas API](#canvas-api)
4. [Assets and Sprites](#assets-and-sprites)
5. [Sprite Transforms](#sprite-transforms)
6. [Input API](#input-api)
7. [Sound API](#sound-api)
8. [Cartridge Format](#cartridge-format)
9. [Data Structures](#data-structures)
10. [Limits and Constants](#limits-and-constants)
11. [Memory Management](#memory-management)
12. [Errors and Debugging](#errors-and-debugging)
13. [Examples](#examples)
14. [API Summary](#api-summary)

---

## Console and Cartridge Basics

- The Lua environment is created by loading a cartridge or by selecting a `.lua`
  file separately.
- The logical canvas is 128 x 128 pixels.
- The HTML canvas is displayed at 4x scale, so it is 512 x 512 pixels.
- Lua code can use the global `lico` table and normal Lua built-ins.
- The console provides three built-in palettes.
- There are 14 visible color entries in each palette, plus transparent entry `0`.
- Sprites are 8 x 8 pixels.
- The game loop targets 60 FPS.

To run a game:

1. Load or continue without a cartridge.
2. Select a cartridge `.json`/`.jsonc` file and optionally a `.lua` file.
3. Configure `lico.setStart`, `lico.setUpdate`, and `lico.startGame`.

If a Lua file is selected, its contents are used instead of the cartridge's
`code` object.

---

## Lifecycle API

### `lico.setStart(start)`

Saves the function that runs once from `lico.startGame()`.

```lua
lico.setStart(function()
  print("Started")
  lico.resetCanvas()
end)
```

**Parameters**

- `start`: Lua function with no required parameters.

**Returns:** Nothing

### `lico.setUpdate(update)`

Saves the function that runs once per update frame.

```lua
lico.setUpdate(function()
  lico.resetCanvas()
end)
```

**Parameters**

- `update`: Lua function with no required parameters.

**Returns:** Nothing

### `lico.startGame()`

Runs the start function once and schedules the update loop with
`requestAnimationFrame`.

```lua
lico.setStart(init)
lico.setUpdate(update)
lico.startGame()
```

**Parameters:** None

**Returns:** Nothing

The loop requests updates at approximately 60 FPS. It does not return a loop
handle or stop function.

---

## Canvas API

### `lico.resetCanvas()`

Clears the canvas and restores its 128 x 128 logical dimensions at 4x scale.

```lua
function update()
  lico.resetCanvas()
  lico.writeLoadedSprite(sprite.get(), {x = 32, y = 32})
end
```

**Parameters:** None

**Returns:** Nothing

Call this before drawing each frame to avoid leaving previous frames visible.

### `lico.fillCanvas(r, g, b)`

Fills the full displayed canvas with an RGB color.

```lua
lico.fillCanvas(16, 20, 32)
```

**Parameters**

- `r`: Red channel (normally `0` through `255`)
- `g`: Green channel (normally `0` through `255`)
- `b`: Blue channel (normally `0` through `255`)

**Returns:** Nothing

`fillCanvas` writes over the physical 512 x 512 canvas. The implementation does
not add a separate clear call before filling.

---

## Assets and Sprites

### `lico.load(index)`

Loads an object from the cartridge at a zero-based array index.

```lua
local player = lico.load(0)
```

**Parameters**

- `index`: Zero-based cartridge item index.

**Returns:** A Lua table with:

- `get()`: returns the loaded object.
- `unload()`: releases the object's fictional runtime memory charge.

The item must exist and memory usage must remain below `MEMORY_SIZE`.

```lua
local player = lico.load(0)
local image = player.get()

if image then
  lico.writeLoadedSprite(image, {x = 50, y = 75})
end

-- When the asset is no longer needed:
player.unload()
```

After `unload()`, `get()` returns `nil`.

Load assets in `setStart` whenever possible. Avoid calling `lico.load()` in
every update frame.

### `lico.writeLoadedSprite(sprite, position, transform?)`

Draws an 8 x 8 loaded image.

```lua
lico.writeLoadedSprite(
  playerSprite,
  {x = 64, y = 64},
  {flipX = true}
)
```

**Parameters**

- `sprite`: Image object returned by `.get()`.
- `position`: `{x = number, y = number}` in logical canvas pixels.
- `transform`: Optional transform table described below.

**Returns:** Nothing

Coordinates are passed through `math.floor` for placement. Parts outside the
canvas are not meaningful even though the implementation may attempt to write
them. Palette entry `0` is transparent and is not drawn.

Changing a sprite with `rotate`, `flipX`, or `flipY` does not mutate the original
cartridge data.

---

## Sprite Transforms

The optional third argument may contain these fields:

```lua
{
  rotate = 45 | 90 | 180,
  flipX = true | false,
  flipY = true | false,
  usePallette = 0 | 1 | 2
}
```

### `rotate`

- `90`: Rotates the sprite 90 degrees clockwise.
- `180`: Reverses the pixel array, rotating the sprite 180 degrees.
- `45`: Applies the implementation's 45-degree pixel skew, not a normal
  bounding-box 45-degree resize.
- Any other value throws `"Invalid rotation value"`.

### `flipX`

Mirrors the sprite horizontally.

### `flipY`

Mirrors the sprite vertically.

### `usePallette`

Overrides the sprite's stored palette. Valid palette indexes are `0`, `1`, and
`2`. The field name is intentionally spelled `usePallette` to match the API.
Passing `nil` or `0` uses the sprite's original palette behavior.

Example:

```lua
lico.writeLoadedSprite(sprite.get(), {x = 24, y = 40}, {
  rotate = 90,
  flipX = true,
  usePallette = 1
})
```

---

## Input API

### `lico.input()`

Returns a snapshot of the currently held keyboard inputs.

```lua
local input = lico.input()

if input.x == -1 then
  player.x = player.x - player.speed
elseif input.x == 1 then
  player.x = player.x + player.speed
end

if input.keyX then
  jump()
end
```

```lua
{
  x = -1 | 0 | 1,
  y = -1 | 0 | 1,
  keyX = boolean,
  keyC = boolean
}
```

**Keyboard mapping**

| Field | Keys |
| --- | --- |
| `x = -1` | Left Arrow |
| `x = 1` | Right Arrow |
| `y = -1` | Up Arrow |
| `y = 1` | Down Arrow |
| `keyX` | `x` key |
| `keyC` | `c` key |

Input is not buffered. Check it in `update()` for held-key behavior. The key
names are not normalized, so `x` and `c` must be typed in lowercase for the
current implementation.

---

## Sound API

### `lico.playLoadedSound(loadedSound, id)`

Plays a loaded sound object's notes sequentially.

```lua
local jump = lico.load(13)
lico.playLoadedSound(jump.get(), 0)
```

**Parameters**

- `loadedSound`: Sound object returned by `.get()`.
- `id`: Number used to group playback timeouts for `lico.stopSound`.

**Returns:** An asynchronous JavaScript promise chain

Before use, verify that the loaded object has `type = "sound"`. A sound sequence
waits for each note's `length` before advancing.

Waveforms:

| Type | Waveform |
| --- | --- |
| `A` | Pulse, approximated with a custom 25% duty waveform |
| `B` | Square |
| `C` | Triangle |
| `D` | Sawtooth |

The frequency is based on C5 (`523.25 Hz`). A note of `0` is C5; positive and
negative notes move by semitones.

### `lico.stopSound(id)`

Clears pending sequence timeouts associated with an ID.

```lua
lico.stopSound(0)
```

**Parameters**

- `id`: The playback ID passed to `lico.playLoadedSound`.

**Returns:** Nothing

The stop function clears scheduled note advancement. It does not directly stop
the currently active Web Audio oscillator, whose own oscillator end time may
still complete.

---

## Cartridge Format

A cartridge is a JSON or JSONC array. Each item is a sprite, sound, or code
object.

### Image

```json
{
  "type": "image",
  "content": {
    "palette": 0,
    "pixels": [0, 0, 0, 1, 1, 0, 0, 0]
  }
}
```

An image must contain 64 pixel values in row-major order. Each pixel is a palette
index for the selected palette. Index `0` is transparent.

The exported image format from the creator contains `palette` and `pixels`
directly. Wrap it as the `content` object and add `"type": "image"` when
creating a cartridge item.

### Sound

```json
{
  "type": "sound",
  "content": [
    {"type": "B", "note": 4, "volume": 1, "length": 350},
    {"type": "B", "note": 0, "volume": 0, "length": 350}
  ]
}
```

### Code

A cartridge may include Lua code in a `code` item:

```json
{
  "type": "code",
  "content": "lico.setUpdate(function()\n  lico.resetCanvas()\nend)\nlico.startGame()"
}
```

The cartridge loader expects to find at least one code item unless a separate
`.lua` file is supplied.

External Lua files are selected alongside the cartridge file and take precedence
over cartridge code.

---

## Data Structures

### Loaded image

```lua
{
  type = "image",
  content = {
    palette = 0,
    pixels = { 0, 0, 0, ... } -- 64 values
  }
}
```

### Loaded sound

```lua
{
  type = "sound",
  content = {
    {
      type = "A" | "B" | "C" | "D",
      note = -15 | ... | 15,
      volume = 0 | 0.25 | 0.3 | 0.5 | 0.75 | 0.85 | 0.9 | 1,
      length = 0 | 1 | 100 | 350 | 500 | 700 | 750 | 1400
    }
  }
}
```

### Asset reference

```lua
{
  get = function(),
  unload = function()
}
```

### Position

```lua
{x = number, y = number}
```

---

## Limits and Constants

| Item | Value |
| --- | --- |
| Logical canvas width | 128 pixels |
| Logical canvas height | 128 pixels |
| Canvas scale | 4x |
| Physical canvas size | 512 x 512 pixels |
| Sprite dimensions | 8 x 8 pixels |
| Palettes | 3 |
| Palette entries | 15 slots each; index `0` transparent |
| Target frame rate | 60 FPS |
| Storage size constant | `1,000,000` bits |
| Runtime memory constant | `131,072` bits |

The storage and memory values are fictional bit limits used by the engine.

Sound constraints:

| Field | Allowed values |
| --- | --- |
| `type` | `A`, `B`, `C`, `D` |
| `note` | `-15` through `15`, inclusive |
| `volume` | `0`, `0.25`, `0.3`, `0.5`, `0.75`, `0.85`, `0.9`, `1` |
| `length` | `0`, `1`, `100`, `350`, `500`, `700`, `750`, `1400` milliseconds |

Invalid sound values are ignored by `playSound` with a browser console warning.

---

## Memory Management

### Loading

```lua
function init()
  spriteRefs = {}

  for i = 0, 12 do
    local ok, ref = pcall(function()
      return lico.load(i)
    end)

    if ok then
      spriteRefs[i] = ref
    end
  end
end
```

### Unloading

```lua
sprite.unload()

-- get() now returns nil
local stillLoaded = sprite.get()
```

The runtime memory bar shows the current loaded-object usage. The storage bar
shows cartridge and external-code usage against `STORAGE_SIZE`.

Memory guidelines:

1. Load assets during initialization.
2. Store references outside `update`.
3. Unload assets that are no longer needed.
4. Avoid repeated loads of the same cartridge item.
5. Keep sprite data at exactly 64 pixels per image.
6. Reuse table data and avoid allocations in hot update loops.

---

## Errors and Debugging

### Cartridge loading errors

The bootstrapper replaces the page with an error screen for loading failures.
Common cartridge-related errors include:

- `"No code in cartridge"`
- `"Cartridge too large to fit in fictional memory."`
- `"UNREACHABLE REACHED, THE WORLD WILL END"`

Use Lua `pcall` around operations that may throw:

```lua
local ok, ref = pcall(function()
  return lico.load(999)
end)

if not ok then
  print("Asset could not be loaded:", ref)
end
```

External Lua script errors are shown as an on-page error and include a reload
button.

### Console output

```lua
print("Score:", score)
print("Player position:", player.x, player.y)
```

### Useful checks

- Verify cartridge item indexes and item count.
- Verify that `.get()` is called after `lico.load`.
- Verify that image data contains 64 numbers.
- Verify that palette indexes are in range.
- Verify that sound values use the allowed enums.
- Check browser console for memory, sprite, and Web Audio warnings.

---

## Examples

### Player movement

```lua
local playerSprite
local player = {x = 64, y = 64, speed = 2}

function init()
  playerSprite = lico.load(0)
end

function update()
  local input = lico.input()

  if input.x == 1 then
    player.x = player.x + player.speed
  elseif input.x == -1 then
    player.x = player.x - player.speed
  end

  if input.y == 1 then
    player.y = player.y + player.speed
  elseif input.y == -1 then
    player.y = player.y - player.speed
  end

  if player.x < 0 then player.x = 0 end
  if player.x > 120 then player.x = 120 end
  if player.y < 0 then player.y = 0 end
  if player.y > 120 then player.y = 120 end

  lico.resetCanvas()
  lico.writeLoadedSprite(playerSprite.get(), player)
end

lico.setStart(init)
lico.setUpdate(update)
lico.startGame()
```

### Transformed sprite

```lua
local enemy

function init()
  enemy = lico.load(4)
end

function update()
  lico.resetCanvas()
  lico.writeLoadedSprite(enemy.get(), {x = 48, y = 48}, {
    rotate = 90,
    flipX = true,
    usePallette = 2
  })
end

lico.setStart(init)
lico.setUpdate(update)
lico.startGame()
```

### Jump sound

```lua
local jump

function init()
  jump = lico.load(13)
end

function update()
  local input = lico.input()

  if input.keyX then
    lico.playLoadedSound(jump.get(), 0)
  end

  if input.keyC then
    lico.stopSound(0)
  end
end

lico.setStart(init)
lico.setUpdate(update)
lico.startGame()
```

Repeated calls with the same sound ID should normally wait until the previous
sequence is no longer needed.

### Collision check

```lua
function rectanglesOverlap(a, b)
  return a.x < b.x + b.w and
         a.x + a.w > b.x and
         a.y < b.y + b.h and
         a.y + a.h > b.y
end
```

---

## API Summary

| API | Parameters | Purpose |
| --- | --- | --- |
| `lico.setStart()` | `function` | Set the one-time initialization function |
| `lico.setUpdate()` | `function` | Set the per-frame update function |
| `lico.startGame()` | None | Run start and begin the frame loop |
| `lico.resetCanvas()` | None | Clear and reset the canvas |
| `lico.fillCanvas()` | `r, g, b` | Fill the canvas with RGB |
| `lico.load()` | `index` | Load a cartridge asset reference |
| `.get()` | None | Retrieve a loaded asset |
| `.unload()` | None | Release an asset's runtime memory charge |
| `lico.writeLoadedSprite()` | `sprite, position, transform?` | Draw a sprite |
| `lico.input()` | None | Read keyboard state |
| `lico.playLoadedSound()` | `loadedSound, id` | Play a sound sequence |
| `lico.stopSound()` | `id` | Clear pending sequence timeouts |
