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
      `<div id="no-cartridge-warning">
      <h1>
  No cartridge loaded!
  <svg
    class="cart-logo"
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
      <div id="nogame-container">
        <div class="pop-button" id="nogame">
          <div class="pop-base"></div>
          <div class="pop-top" id="file-btn">Continue without a cartridge</div>
        </div>
        <div class="pop-button" id="loadcart">
          <div class="pop-base"></div>
          <div class="pop-top" id="file-btn">Load a cartridge</div>
        </div>
      </div>
    </div>
    
    <div id="no-cartridge-warning-bg"></div>`,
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
