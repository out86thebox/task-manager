"use strict";

/* 01. DOM elements */
const listForm = document.getElementById("listForm");
const listInput = document.getElementById("listInput");
const listSelect = document.getElementById("listSelect");
const listError = document.getElementById("listError");
const deleteListBtn = document.getElementById("deleteListBtn");
const listHint = document.getElementById("listHint");
const activeListName = document.getElementById("activeListName");
const taskForm = document.getElementById("taskForm");
const taskInput = document.getElementById("taskInput");
const taskList = document.getElementById("taskList");
const taskError = document.getElementById("taskError");
const storageError = document.getElementById("storageError");
const totalCountElement = document.getElementById("totalCount");
const completedCountElement = document.getElementById("completedCount");
const remainingCountElement = document.getElementById("remainingCount");
const deletedCountElement = document.getElementById("deletedCount");
const renameListBtn = document.getElementById("renameListBtn");
const renameForm = document.getElementById("renameForm");
const renameInput = document.getElementById("renameInput");
const renameError = document.getElementById("renameError");
const cancelRenameBtn = document.getElementById("cancelRenameBtn");

/* 02. Settings and state */
const STORAGE_KEYS = {
    lists: "taskLists",
    activeList: "activeListId",
    legacyTasks: "tasks",
    legacyDeletedCount: "deletedCount"
};
const DEFAULT_LIST_ID = "default";
const DEFAULT_LIST_NAME = "My Stuffs";
const EXPLOSION_TIME = 550;
const PARTICLE_TIME = 850;
const FLASH_TIME = 300;
const PARTICLE_COUNT = 24;
const PARTICLE_COLORS = ["#ff4500", "#ffcc00", "#ff1744", "#ff9100", "#ffd600"];
let lists = [];
let activeListId = DEFAULT_LIST_ID;
let storageWritable = true;

/* 03. Utilities and validation */
function createId() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
        return crypto.randomUUID();
    }
    return `${Date.now()}-${Math.random()}`;
}
function createList(name, id = createId()) {
    return { id, name, tasks: [], deletedCount: 0 };
}
function createTask(text) {
    return { id: createId(), text, completed: false };
}
function getActiveList() {
    return lists.find(list => list.id === activeListId);
}
function clearError(input, errorElement) {
    errorElement.hidden = true;
    input.removeAttribute("aria-invalid");
}
function showInputError(input, errorElement, message) {
    errorElement.textContent = message;
    errorElement.hidden = false;

    input.setAttribute("aria-invalid", "true");
    input.focus();
}

function validateInput(input, errorElement) {
    const value = input.value.trim();

    if (!value) {
        showInputError(
            input,
            errorElement,
            "this is still empty dummy"
        );

        return null;
    }

    clearError(input, errorElement);

    return value;
}

function isDuplicateListName(name, excludedId = null) {
    const normalizedName = name.trim().toLowerCase();

    return lists.some(list =>
        list.id !== excludedId &&
        list.name.trim().toLowerCase() === normalizedName
    );
}
function showStorageError(message) {
    storageError.textContent = message;
    storageError.hidden = false;
}

/* 04. List management */
function addList(event) {
    event.preventDefault();

    if (!storageWritable) return;

    const name = validateInput(listInput, listError);

    if (!name) return;

    if (isDuplicateListName(name)) {
        showInputError(
            listInput,
            listError,
            "Trying to stay organized. DO BETTER."
        );

        return;
    }

    const list = createList(name);
    const nextLists = [...lists, list];

    if (!saveTasks(nextLists, list.id)) return;

    lists = nextLists;
    listInput.value = "";

    switchList(list.id);

    taskInput.focus();
}

function switchList(id) {
    if (!lists.some(list => list.id === id)) {
        listSelect.value = activeListId;
        return;
    }

    closeRenameForm();

    activeListId = id;
    taskInput.value = "";

    clearError(taskInput, taskError);
    clearError(listInput, listError);

    updateApp();
}

// Open the rename form
function openRenameForm() {
    const list = getActiveList();

    if (!list || !storageWritable) return;

    renameInput.value = list.name;

    clearError(renameInput, renameError);

    renameForm.hidden = false;

    renameInput.focus();
    renameInput.select();
}

// Close the rename form
function closeRenameForm() {
    renameForm.hidden = true;
    renameInput.value = "";

    clearError(renameInput, renameError);
}

// Save the renamed list
function renameList(event) {
    event.preventDefault();

    const list = getActiveList();

    if (!list || !storageWritable) return;

    const name = validateInput(renameInput, renameError);

    if (!name) return;

    if (isDuplicateListName(name, list.id)) {
        showInputError(
            renameInput,
            renameError,
            "Trying to stay organized. DO BETTER."
        );

        return;
    }

    const nextLists = lists.map(item =>
        item.id === list.id
            ? { ...item, name }
            : item
    );

    if (!saveTasks(nextLists, activeListId)) return;

    lists = nextLists;

    closeRenameForm();
    displayLists();

    renameListBtn.focus();
}
function deleteList() {
    const list = getActiveList();
    if (!list || lists.length <= 1 || !storageWritable) return;
    const confirmed = window.confirm(
        `Really? Delete "${list.name}" and its ${list.tasks.length} current task(s)?\n\n` +
        "Its deleted-task history will also be removed. This cannot be undone in the app. You silly goose, you should back up your data if you want to keep it."
    );
    if (!confirmed) return;

    // Save the proposed deletion before changing the interface.
    const remaining = lists.filter(item => item.id !== list.id);
    const nextId = remaining[0].id;
    if (!saveTasks(remaining, nextId)) return;
    lists = remaining;
activeListId = nextId;
closeRenameForm();
    taskInput.value = "";
    clearError(taskInput, taskError);
    clearError(listInput, listError);
    displayLists();
    displayTasks();
    listSelect.focus();
}
function displayLists() {
    const fragment = document.createDocumentFragment();
    lists.forEach(list => {
        const option = document.createElement("option");
        option.value = list.id;
        option.textContent = list.name;
        fragment.appendChild(option);
    });
    listSelect.replaceChildren(fragment);
    listSelect.value = activeListId;
    activeListName.textContent = getActiveList().name;
    deleteListBtn.disabled = lists.length <= 1 || !storageWritable;
renameListBtn.disabled = !storageWritable;
    listHint.hidden = lists.length > 1;
}

/* 05. Task management */
function addTask(event) {
    event.preventDefault();
    const text = validateInput(taskInput, taskError);
    if (!text) return;
    getActiveList().tasks.push(createTask(text));
    taskInput.value = "";
    updateTasks();
    taskInput.focus();
}
function toggleTask(listId, taskId, completed, text) {
    const list = lists.find(item => item.id === listId);
    const task = list?.tasks.find(item => item.id === taskId);
    if (!task) return;
    task.completed = completed;
    text.classList.toggle("completed", completed);
    saveTasks();
    updateTaskCounter();
}
function deleteTask(listId, taskId, element, button, checkbox) {
    const list = lists.find(item => item.id === listId);
    if (!list || !list.tasks.some(task => task.id === taskId)) return;
    // Remove from state immediately, so a refresh cannot undo the deletion.
    list.tasks = list.tasks.filter(task => task.id !== taskId);
    list.deletedCount += 1;
    button.disabled = true;
    checkbox.disabled = true;
    saveTasks();
    updateTaskCounter();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        element.remove();
        return;
    }
    createParticles(element);
    element.classList.add("exploding");
    removeAfterAnimation(element, EXPLOSION_TIME);
}
// Save an edited task
function editTask(listId, taskId, newText) {
    if (!storageWritable) return false;

    const list = lists.find(item => item.id === listId);
    const task = list?.tasks.find(item => item.id === taskId);

    if (!task) return false;

    const text = newText.trim();

    if (!text) return false;

    const nextLists = lists.map(item =>
        item.id === listId
            ? {
                ...item,
                tasks: item.tasks.map(currentTask =>
                    currentTask.id === taskId
                        ? { ...currentTask, text }
                        : currentTask
                )
            }
            : item
    );

    if (!saveTasks(nextLists, activeListId)) return false;

    lists = nextLists;

    return true;
}

// Open the inline task editor
function openTaskEditor(listId, taskId, element) {
    if (!storageWritable || listId !== activeListId) return;

    const list = lists.find(item => item.id === listId);
    const task = list?.tasks.find(item => item.id === taskId);

    if (!task) return;

    // Create the editing form
    const form = document.createElement("form");
    form.className = "task-edit-form";
    form.noValidate = true;

    // Create the text input
    const input = document.createElement("input");
    input.type = "text";
    input.className = "task-edit-input";
    input.value = task.text;
    input.required = true;
    input.autocomplete = "off";
    input.setAttribute("aria-label", "Edit task name");

    // Create the error message
    const error = document.createElement("p");
    error.className = "task-edit-error";
    error.id = `edit-error-${taskId}`;
    error.hidden = true;
    error.setAttribute("role", "alert");

    input.setAttribute("aria-describedby", error.id);

    // Create the Save button
    const saveButton = document.createElement("button");
    saveButton.type = "submit";
    saveButton.className = "save-edit-btn";
    saveButton.textContent = "Save";

    // Create the Cancel button
    const cancelButton = document.createElement("button");
    cancelButton.type = "button";
    cancelButton.className = "cancel-edit-btn";
    cancelButton.textContent = "Cancel";

    // Restore the normal task row
    function closeEditor() {
        const currentList = lists.find(item => item.id === listId);
        const currentTask = currentList?.tasks.find(
            item => item.id === taskId
        );

        if (!currentTask || !element.isConnected) return;

        const replacement = createTaskElement(currentTask, listId);

        element.replaceWith(replacement);
        replacement.querySelector(".edit-btn").focus();
    }

    // Save changes
    form.addEventListener("submit", event => {
        event.preventDefault();

        const newText = validateInput(input, error);

        if (!newText) return;

        if (editTask(listId, taskId, newText)) {
            closeEditor();
        }
    });

    // Cancel changes
    cancelButton.addEventListener("click", closeEditor);

    // Clear error while typing
    input.addEventListener("input", () => {
        clearError(input, error);
    });

    // Press Escape to cancel
    form.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            event.preventDefault();
            closeEditor();
        }
    });

    form.append(input, error, saveButton, cancelButton);

    element.replaceChildren(form);

    input.focus();
    input.select();
}
/* 06. Rendering */
function updateTaskCounter() {
    const list = getActiveList();
    const total = list.tasks.length;
    const completed = list.tasks.filter(task => task.completed).length;
    totalCountElement.textContent = total;
    completedCountElement.textContent = completed;
    remainingCountElement.textContent = total - completed;
    deletedCountElement.textContent = list.deletedCount;
}
function createTaskElement(task, listId) {
    const li = document.createElement("li");

    // Completion checkbox
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = task.completed;
    checkbox.setAttribute("aria-label", `Complete ${task.text}`);

    // Task text
    const text = document.createElement("span");
    text.className = "task-text";
    text.textContent = task.text;
    text.classList.toggle("completed", task.completed);

    // Edit button
    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.className = "edit-btn";
    editButton.textContent = "Edit";
    editButton.disabled = !storageWritable;
    editButton.setAttribute("aria-label", `Edit ${task.text}`);

    // Delete button
    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "delete-btn";
    deleteButton.textContent = "Delete";
    deleteButton.setAttribute("aria-label", `Delete ${task.text}`);

    // Complete task
    checkbox.addEventListener("change", () => {
        toggleTask(listId, task.id, checkbox.checked, text);
    });

    // Edit task
    editButton.addEventListener("click", () => {
        openTaskEditor(listId, task.id, li);
    });

    // Delete task
    deleteButton.addEventListener("click", () => {
        editButton.disabled = true;
        deleteTask(listId, task.id, li, deleteButton, checkbox);
    });

    li.append(checkbox, text, editButton, deleteButton);

    return li;
}
function displayTasks() {
    const list = getActiveList();
    const fragment = document.createDocumentFragment();
    list.tasks.forEach(task => fragment.appendChild(createTaskElement(task, list.id)));
    taskList.replaceChildren(fragment);
    updateTaskCounter();
}

/* 07. Explosion effects */
function removeAfterAnimation(element, duration) {
    const timer = setTimeout(() => element.remove(), duration + 100);
    element.addEventListener("animationend", () => {
        clearTimeout(timer);
        element.remove();
    }, { once: true });
}
function createExplosionElement(className, x, y) {
    const element = document.createElement("span");
    element.className = className;
    element.setAttribute("aria-hidden", "true");
    element.style.left = `${x}px`;
    element.style.top = `${y}px`;
    return element;
}
function createParticles(element) {
    const rect = element.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const fragment = document.createDocumentFragment();
    const flash = createExplosionElement("explosion-flash", x, y);
    fragment.appendChild(flash);
    removeAfterAnimation(flash, FLASH_TIME);
    for (let i = 0; i < PARTICLE_COUNT; i++) {
        const particle = createExplosionElement("explosion-particle", x, y);
        const angle = Math.PI * 2 * i / PARTICLE_COUNT;
        const distance = 80 + Math.random() * 100;
        particle.style.setProperty("--x", `${Math.cos(angle) * distance}px`);
        particle.style.setProperty("--y", `${Math.sin(angle) * distance}px`);
        particle.style.setProperty("--particle-color", PARTICLE_COLORS[i % PARTICLE_COLORS.length]);
        fragment.appendChild(particle);
        removeAfterAnimation(particle, PARTICLE_TIME);
    }
    document.body.appendChild(fragment);
}

/* 08. Storage validation and migration */
function isValidTask(task) {
    return task !== null && typeof task === "object" &&
        typeof task.id === "string" && typeof task.text === "string" &&
        typeof task.completed === "boolean";
}
function hasUniqueIds(items) {
    return new Set(items.map(item => item.id)).size === items.length;
}
function isValidList(list) {
    return list !== null && typeof list === "object" &&
        typeof list.id === "string" && typeof list.name === "string" &&
        Array.isArray(list.tasks) && list.tasks.every(isValidTask) &&
        hasUniqueIds(list.tasks) && Number.isSafeInteger(list.deletedCount) &&
        list.deletedCount >= 0;
}
function migrateLegacyData() {
    const list = createList(DEFAULT_LIST_NAME, DEFAULT_LIST_ID);
    const tasks = JSON.parse(localStorage.getItem(STORAGE_KEYS.legacyTasks) || "[]");
    const count = Number(localStorage.getItem(STORAGE_KEYS.legacyDeletedCount));
    if (!Array.isArray(tasks) || !tasks.every(isValidTask) || !hasUniqueIds(tasks)) {
        throw new Error("Invalid legacy tasks.");
    }
    list.tasks = tasks;
    list.deletedCount = Number.isSafeInteger(count) && count >= 0 ? count : 0;
    return [list];
}
function loadTasks() {
    try {
        const saved = localStorage.getItem(STORAGE_KEYS.lists);
        const loaded = saved === null ? migrateLegacyData() : JSON.parse(saved);
        if (!Array.isArray(loaded) || !loaded.length || !loaded.every(isValidList) || !hasUniqueIds(loaded)) {
            throw new Error("Invalid saved lists.");
        }
        lists = loaded;
        const selected = localStorage.getItem(STORAGE_KEYS.activeList);
        activeListId = lists.some(list => list.id === selected) ? selected : lists[0].id;
    } catch (error) {
        console.error("Could not load lists:", error);
        storageWritable = false;
        lists = [createList(DEFAULT_LIST_NAME, DEFAULT_LIST_ID)];
        activeListId = DEFAULT_LIST_ID;
        showStorageError("Saved data could not be loaded. Original storage is preserved; changes in this session will not be saved.");
    }
}
function saveTasks(nextLists = lists, nextId = activeListId) {
    if (!storageWritable) return false;
    try {
        localStorage.setItem(STORAGE_KEYS.lists, JSON.stringify(nextLists));
    } catch (error) {
        console.error("Could not save lists:", error);
        showStorageError("Changes could not be saved. Check browser storage before refreshing.");
        return false;
    }
    // The list data is authoritative; selection is a separate preference.
    try {
        localStorage.setItem(STORAGE_KEYS.activeList, nextId);
        storageError.hidden = true;
    } catch (error) {
        console.error("Could not save selection:", error);
        showStorageError("Lists were saved, but the selected list could not be remembered.");
    }
    return true;
}

/* 09. Updates and initialization */
function updateTasks() {
    saveTasks();
    displayTasks();
}
function updateApp() {
    saveTasks();
    displayLists();
    displayTasks();
}
function init() {
    loadTasks();

    // List management
    listForm.addEventListener("submit", addList);

    listSelect.addEventListener("change", () => {
        switchList(listSelect.value);
    });

    deleteListBtn.addEventListener("click", deleteList);

    listInput.addEventListener("input", () => {
        clearError(listInput, listError);
    });

    // List renaming
    renameListBtn.addEventListener("click", openRenameForm);

    renameForm.addEventListener("submit", renameList);

    cancelRenameBtn.addEventListener("click", () => {
        closeRenameForm();
        renameListBtn.focus();
    });

    renameInput.addEventListener("input", () => {
        clearError(renameInput, renameError);
    });

    renameForm.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            event.preventDefault();
            closeRenameForm();
            renameListBtn.focus();
        }
    });

    // Task management
    taskForm.addEventListener("submit", addTask);

    taskInput.addEventListener("input", () => {
        clearError(taskInput, taskError);
    });

    updateApp();
}

init();
