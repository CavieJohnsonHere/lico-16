import { parse } from "jsonc-parser";
import { addCodeStorageUsage, loadCartridge, logStorage } from "./cartridge";
import { startGame, setStart, setUpdate } from "./game";
import handleClick from "./handleClick";
import { handleKeyDown, handleKeyUp, keysPressed } from "./handleInput";
import { load, writeLoadedSprite } from "./memory";
import { playLoadedSound, stopSound } from "./playSound";
import resetCanvas from "./resetCanvas";
import * as luainjs from "lua-in-js";
import fillCanvas from "./fillCanvas";

export default async function bootstrapGame({
  ensureSelectedFile,
  canvasElement,
}: {
  ensureSelectedFile: boolean;
  canvasElement: HTMLElement;
}) {
  // Remove the overlay after the first click
  const overlay = document.getElementById("overlay");
  if (overlay) {
    overlay.remove();
  }

  let rawFiles = document.querySelector("input")?.files;

  if (!rawFiles) {
    document.body.innerHTML = `<h1>Something went wrong</h1>`;
    return;
  }

  let files = Array.from(rawFiles);

  let jsonFiles = files.filter(
    (file) => file.name.endsWith(".json") || file.name.endsWith(".jsonc"),
  );
  const luaFiles = files.filter((file) => file.name.endsWith(".lua"));

  if (!jsonFiles[0] && ensureSelectedFile) {
    document.body.insertAdjacentHTML(
      "beforeend",
      `<div id="no-cartridge-warning" class="absolute top-1/2 left-1/2 z-40 -translate-x-1/2 -translate-y-1/2 border-b-10 border-stone-900 p-8 before:absolute before:inset-0 before:-z-10 before:bg-stone-800 before:brightness-125 text-white">
      <h1 class="flex justify-center gap-8 mb-8 text-2xl">
  No cartridge loaded!
  <svg
  class="text-white animate-cart-logo-ping"
    viewBox="0 0 24 24"
    width="24"
    height="24"
    overflow="visible"
    role="img"
    aria-label="Cartridge"
  >
    <defs>
      <path
        id="cart-solid"
        d="
          M6 0H12V6H6Z
          M12 0H18V6H12Z
          M0 12H24V18H0Z
          M0 18H18V24H0Z
        "
      />

      <path
        id="cart-fade"
        d="M0 6H24V12H0Z"
      />
    </defs>

    <g class="cart-logo-ping">
      <use href="#cart-fade" fill="currentColor" opacity=".667" />
      <use href="#cart-solid" fill="currentColor" />
    </g>
  </svg>
</h1>
      </h1>
      <div id="nogame-container" class="grid gap-5">
  <div class="group relative w-fit cursor-pointer select-none" id="nogame">
    <div class="absolute bottom-0 left-0 z-1 size-full bg-red-900 brightness-75"></div>
    <div
      class="relative -top-1.75 z-2 bg-red-900 px-5 py-2.5 text-[16px] text-white transition-[top] duration-1000 ease-spring group-hover:-top-3 group-active:top-0 group-active:duration-100 group-active:ease-in-out"
    >
      Continue without a cartridge
    </div>
  </div>
  <div class="group relative w-fit cursor-pointer select-none" id="loadcart">
    <div class="absolute bottom-0 left-0 z-1 size-full bg-red-900 brightness-75"></div>
    <div
      class="relative -top-1.75 z-2 bg-red-900 px-5 py-2.5 text-[16px] text-white transition-[top] duration-1000 ease-spring group-hover:-top-3 group-active:top-0 group-active:duration-100 group-active:ease-in-out"
    >
      Load a cartridge
    </div>
  </div>
</div>
</div>
<div id="no-cartridge-warning-bg" class="absolute top-0 left-0 z-39 h-screen w-screen bg-black/50 backdrop-blur-[5px]"></div>`,
    );

    document.querySelector("#nogame")?.addEventListener("click", () => {
      document.body.querySelector("div#no-cartridge-warning")?.remove();
      document.body.querySelector("div#no-cartridge-warning-bg")?.remove();

      bootstrapGame({ ensureSelectedFile: false, canvasElement });
    });

    document.querySelector("#loadcart")?.addEventListener("click", () => {
      const fileInput =
        document.querySelector<HTMLInputElement>('input[type="file"]');
      fileInput!.click();

      const a = () => {
        rawFiles = document.querySelector("input")?.files;

        if (!rawFiles) {
          document.body.innerHTML = `<h1>Something went wrong</h1>`;
          return;
        }

        files = Array.from(rawFiles);

        jsonFiles = files.filter(
          (file) => file.name.endsWith(".json") || file.name.endsWith(".jsonc"),
        );

        if (jsonFiles.length > 0) {
          document.body.querySelector("div#no-cartridge-warning")?.remove();
          document.body.querySelector("div#no-cartridge-warning-bg")?.remove();

          bootstrapGame({ ensureSelectedFile: false, canvasElement });
        } else {
          requestAnimationFrame(a);
        }
      };

      a();
    });

    return;
  }

  document.removeEventListener(
    "click",
    handleClick as EventListenerOrEventListenerObject,
  );
  document.removeEventListener("keydown", handleKeyDown);
  document.removeEventListener("keyup", handleKeyUp);
  document.addEventListener("keydown", handleKeyDown);
  document.addEventListener("keyup", handleKeyUp);
  document.addEventListener(
    "click",
    handleClick as EventListenerOrEventListenerObject,
  );

  let code = "";

  const codeFromFile = (await luaFiles[0]?.text()) || "";

  const codeError = loadCartridge(
    parse((await jsonFiles[0]?.text()) || "") || [],
  );

  if (
    codeError.isErrored &&
    !(codeError.error == "No code in cartridge" && codeFromFile)
  ) {
    console.error("Error loading cartridge:", codeError.error);
    document.body.innerHTML = `<h1><span>Error loading cartridge:</span> ${codeError.error}</h1>`;
    return;
  } else if (codeFromFile) {
    code = codeFromFile;
    addCodeStorageUsage(code);
  } else if (codeError.isErrored) {
    document.body.innerHTML = `<h1><span>Error loading cartridge:</span> ${codeError.error}</h1>`;
    return;
  } else {
    code = codeError.content;
  }

  console.log("Cartridge loaded successfully");

  logStorage();

  const env = luainjs.createEnv();
  try {
    const lib = new luainjs.Table({
      setStart,
      setUpdate,
      load,
      writeLoadedSprite,
      startGame,
      resetCanvas,
      playLoadedSound,
      stopSound,
      fillCanvas,
      input: () =>
        new luainjs.Table({
          x: keysPressed.get("ArrowRight")
            ? 1
            : keysPressed.get("ArrowLeft")
              ? -1
              : 0,
          y: keysPressed.get("ArrowDown")
            ? 1
            : keysPressed.get("ArrowUp")
              ? -1
              : 0,
          keyX: keysPressed.get("x") || false,
          keyC: keysPressed.get("c") || false,
        }),
    });
    env.loadLib("lico", lib);

    env.parse(code).exec();
  } catch (e) {
    console.error("Error executing Lua script:", e);
    document.body.innerHTML = `<div><h1><span>Error executing Lua script:</span> ${e}</h1></div><button>Reload</button>`;
    document.querySelector("button")?.addEventListener("click", () => {
      window.location.reload();
    });
  }
}
