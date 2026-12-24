export function confirmDialog(message, { title = "Are you sure?", confirmText = "Delete" } = {}) {
  return new Promise((resolve) => {
    const dialog = document.createElement("dialog");
    dialog.className = "confirm-dialog";
    dialog.innerHTML = `
      <h2 class="h5"></h2>
      <p class="text-muted"></p>
      <div class="d-flex justify-content-end gap-2">
        <button type="button" class="btn btn-outline-secondary">Cancel</button>
        <button type="button" class="btn btn-danger"></button>
      </div>`;
    dialog.querySelector("h2").textContent = title;
    dialog.querySelector("p").textContent = message;
    const [cancel, ok] = dialog.querySelectorAll("button");
    ok.textContent = confirmText;
    cancel.onclick = () => dialog.close("no");
    ok.onclick = () => dialog.close("yes");
    dialog.onclose = () => {
      dialog.remove();
      resolve(dialog.returnValue === "yes");
    };
    document.body.appendChild(dialog);
    dialog.showModal();
  });
}