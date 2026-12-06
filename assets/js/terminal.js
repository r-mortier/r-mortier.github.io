document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("terminal-form");
  const input = document.getElementById("terminal-input");
  const output = document.getElementById("terminal-output");
  const clearButton = document.getElementById("terminal-clear");
  if (!form || !input || !output) return;

  const history = [];
  let historyIndex = 0;
  const socials = [
    { name: "last.fm @RoboCookieOff", href: "https://www.last.fm/user/RoboCookieOff" },
    { name: "instagram @whaeeeeeee", href: "https://www.instagram.com/whaeeeeeee" },
    { name: "docker @wxrned404", href: "https://hub.docker.com/u/wxrned404" }
  ];

  function addLine(text, className = "terminal-response") {
    const line = document.createElement("p");
    line.className = className;
    line.textContent = text;
    output.append(line);
  }

  function addSocialLinks() {
    const line = document.createElement("p");
    line.className = "terminal-response";
    socials.forEach((social, index) => {
      if (index) line.append(document.createTextNode("  ·  "));
      const link = document.createElement("a");
      link.href = social.href;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = social.name;
      line.append(link);
    });
    output.append(line);
  }

  function showHelp() {
    addLine("Available commands:");
    addLine("  help                         show this command list");
    addLine("  me [about|interests|now]     learn a little about R.");
    addLine("  projects                     see what I'm building");
    addLine("  circle                       meet someone in my circle");
    addLine("  links                        find me elsewhere");
    addLine("  clear                        clear the terminal");
  }

  function runCommand(rawCommand) {
    const command = rawCommand.trim();
    if (!command) return;

    if (command.toLowerCase() === "clear") {
      output.replaceChildren();
      return;
    }

    const echo = document.createElement("p");
    echo.className = "terminal-command";
    const prompt = document.createElement("span");
    prompt.textContent = "r@mortier.dev:~$ ";
    echo.append(prompt, document.createTextNode(command));
    output.append(echo);

    const [name, ...args] = command.toLowerCase().split(/\s+/);
    const subcommand = args[0];
    switch (name) {
      case "help":
        showHelp();
        break;
      case "me":
        if (!subcommand || subcommand === "about") {
          addLine("I'm R. — a digital wanderer, music obsessive, and builder of things that make the internet feel a little more personal.");
        } else if (subcommand === "interests") {
          addLine("Curious by nature: always learning, always listening, and drawn to making the internet feel more personal.");
        } else if (subcommand === "now") {
          addLine("Currently: #onthegrind — learning, building, and keeping a soundtrack close.");
        } else {
          addLine(`I don't know "me ${subcommand}". Try: me about, me interests, or me now.`);
        }
        break;
      case "projects":
        addLine("Featured project: this personal corner of the web — a home for my story, always-on music player, circle, and links.");
        addLine("Explore: terminal · circle · connect, with music always at hand.");
        break;
      case "circle":
        addLine("A few of the humans I'm lucky to know:");
        addLine("emir — the one and only.");
        break;
      case "links":
        addLine("Find me elsewhere:");
        addSocialLinks();
        break;
      default:
        addLine(`Command not found: ${name}. Type "help" to see what you can do.`);
    }
    output.scrollTop = output.scrollHeight;
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const command = input.value.trim();
    if (!command) return;
    if (command.toLowerCase() !== "clear") {
      history.push(command);
      historyIndex = history.length;
    }
    runCommand(command);
    input.value = "";
    input.focus();
  });

  clearButton?.addEventListener("click", () => {
    output.replaceChildren();
    input.focus();
  });

  input.addEventListener("keydown", (event) => {
    if (event.key === "ArrowUp") {
      event.preventDefault();
      historyIndex = Math.max(0, historyIndex - 1);
      input.value = history[historyIndex] || "";
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      historyIndex = Math.min(history.length, historyIndex + 1);
      input.value = history[historyIndex] || "";
    }
  });

  document.querySelectorAll(".terminal-suggestion").forEach((button) => {
    button.addEventListener("click", () => {
      input.value = button.dataset.command;
      form.requestSubmit();
      input.focus();
    });
  });
});
