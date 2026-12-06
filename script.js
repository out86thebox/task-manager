
"use strict";

/* ==================================================
   GET STUFF DONE
   Application JavaScript
================================================== */


/* ==================================================
   01. DOM ELEMENTS
================================================== */

// List management
const listForm = document.getElementById("listForm");
const listInput = document.getElementById("listInput");
const listSelect = document.getElementById("listSelect");
const listError = document.getElementById("listError");
const activeListName = document.getElementById("activeListName");

// Task management
const taskForm = document.getElementById("taskForm");
const taskInput = document.getElementById("taskInput");
const taskList = document.getElementById("taskList");
const taskError = document.getElementById("taskError");

// Task counters
const totalCountElement = document.getElementById("totalCount");
const completedCountElement = document.getElementById("completedCount");
const remainingCountElement = document.getElementById("remainingCount");
const deletedCountElement = document.getElementById("deletedCount");


/* ==================================================
   02. APPLICATION SETTINGS
================================================== */

const STORAGE_KEYS = {
    lists: "taskLists",
    activeList: "activeListId",
    legacyTasks: "tasks",
    legacyDeletedCount: "deletedCount"
};

const DEFAULT_LIST_ID = "default";
const DEFAULT_LIST_NAME = "My Stuffs";

// Animation settings
const EXPLOSION_TIME = 550;
const PARTICLE_TIME = 850;
const FLASH_TIME = 300;
const PARTICLE_COUNT = 24;

const PARTICLE_COLORS = [
    "#ff4500",
    "#ffcc00",
    "#ff1744",
    "#ff9100",
    "#ffd600"
];


/* ==================================================
   03. APPLICATION STATE
================================================== */

let lists = [];
let activeListId = DEFAULT_LIST_ID;

const deletingTasks = new Set();

// Protect existing storage if loading fails
let storageWritable = true;


/* ==================================================
   04. UTILITY FUNCTIONS
================================================== */

// Generate a unique ID for a task or list
function createId() {
    if (
        typeof crypto !== "undefined" &&
        typeof crypto.randomUUID === "function"
    ) {
        return crypto.randomUUID();
    }

    return `${Date.now()}-${Math.random()}`;
}

// Find the currently selected list
function getActiveList() {
    return lists.find(list => list.id === activeListId);
}

// Create an empty list
function createList(name, id = createId()) {
    return {
        id,
        name,
        tasks: [],
        deletedCount: 0
    };
}

// Create a new task
function createTask(text) {
    return {
        id: createId(),
        text,
        completed: false
    };
}

// Validate text input
function validateInput(input, errorElement) {
    const value = input.value.trim();

    errorElement.hidden = Boolean(value);

    if (!value) {
        input.setAttribute("aria-invalid", "true");
        input.focus();
        return null;
    }

    input.removeAttribute("aria-invalid");

    return value;
}

// Clear a validation message
function clearError(input, errorElement) {
    errorElement.hidden = true;
    input.removeAttribute("aria-invalid");
}

// Check whether reduced motion is enabled
function prefersReducedMotion() {
    return window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    ).matches;
}


/* ==================================================
   05. LIST MANAGEMENT
================================================== */

// Create a new list
function addList(event) {
    event.preventDefault();

    const name = validateInput(listInput, listError);

    if (!name) {
        return;
    }

    const newList = createList(name);

    lists.push(newList);

    listInput.value = "";

    switchList(newList.id);

    taskInput.focus();
}

// Switch between existing lists
function switchList(id) {
    const selectedList = lists.find(list => list.id === id);

    if (!selectedList) {
        listSelect.value = activeListId;
        return;
    }

    activeListId = selectedList.id;

    taskInput.value = "";

    clearError(taskInput, taskError);
    clearError(listInput, listError);

    updateApp();
}

// Display available lists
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

    const activeList = getActiveList();

    activeListName.textContent =
        activeList?.name ?? DEFAULT_LIST_NAME;
}


/* ==================================================
   06. TASK MANAGEMENT
================================================== */

// Add a task to the active list
function addTask(event) {
    event.preventDefault();

    const text = validateInput(taskInput, taskError);
    const activeList = getActiveList();

    if (!text || !activeList) {
        return;
    }

    activeList.tasks.push(createTask(text));

    taskInput.value = "";

    updateTasks();

    taskInput.focus();
}

// Toggle a task's completion status
function toggleTask(id) {
    const activeList = getActiveList();

    if (!activeList || deletingTasks.has(id)) {
        return;
    }

    const task = activeList.tasks.find(task => task.id === id);

    if (!task) {
        return;
    }

    task.completed = !task.completed;

    updateTasks();
}

// Delete a task from its original list
function deleteTask(listId, taskId) {
    const list = lists.find(list => list.id === listId);

    if (!list) {
        return;
    }

    const previousTotal = list.tasks.length;

    list.tasks = list.tasks.filter(
        task => task.id !== taskId
    );

    // Count only tasks that were actually removed
    list.deletedCount += previousTotal - list.tasks.length;

    saveTasks();
}


/* ==================================================
   07. TASK COUNTERS
================================================== */

function updateTaskCounter() {
    const activeList = getActiveList();

    if (!activeList) {
        return;
    }

    const total = activeList.tasks.length;

    const completed = activeList.tasks.filter(
        task => task.completed
    ).length;

    const remaining = total - completed;

    totalCountElement.textContent = total;
    completedCountElement.textContent = completed;
    remainingCountElement.textContent = remaining;
    deletedCountElement.textContent = activeList.deletedCount;
}


/* ==================================================
   08. TASK RENDERING
================================================== */

// Build an individual task element
function createTaskElement(task) {
    const li = document.createElement("li");

    // Task checkbox
    const checkbox = document.createElement("input");

    checkbox.type = "checkbox";
    checkbox.checked = task.completed;

    checkbox.setAttribute(
        "aria-label",
        `Complete ${task.text}`
    );

    checkbox.addEventListener("change", () => {
        toggleTask(task.id);
    });

    // Task description
    const text = document.createElement("span");

    text.className = "task-text";
    text.textContent = task.text;

    text.classList.toggle(
        "completed",
        task.completed
    );

    // Delete button
    const deleteBtn = document.createElement("button");

    deleteBtn.type = "button";
    deleteBtn.className = "delete-btn";
    deleteBtn.textContent = "Delete";

    deleteBtn.setAttribute(
        "aria-label",
        `Delete ${task.text}`
    );

    deleteBtn.addEventListener("click", () => {
        explodeTask(task.id, li, deleteBtn);
    });

    // Assemble the task
    li.append(checkbox, text, deleteBtn);

    return li;
}

// Display all tasks belonging to the active list
function displayTasks() {
    const activeList = getActiveList();
    const fragment = document.createDocumentFragment();

    if (!activeList) {
        taskList.replaceChildren();
        return;
    }

    activeList.tasks.forEach(task => {
        if (!deletingTasks.has(task.id)) {
            fragment.appendChild(
                createTaskElement(task)
            );
        }
    });

    taskList.replaceChildren(fragment);

    updateTaskCounter();
}


/* ==================================================
   09. EXPLOSION ANIMATIONS
================================================== */

// Remove animation elements safely
function removeAfterAnimation(element, duration) {
    const timeout = setTimeout(() => {
        element.remove();
    }, duration + 100);

    element.addEventListener(
        "animationend",
        () => {
            clearTimeout(timeout);
            element.remove();
        },
        { once: true }
    );
}

// Create an explosion element at a specific position
function createExplosionElement(className, x, y) {
    const element = document.createElement("span");

    element.className = className;

    element.setAttribute("aria-hidden", "true");

    element.style.left = `${x}px`;
    element.style.top = `${y}px`;

    return element;
}

// Generate the explosion flash and particles
function createParticles(element) {
    const rect = element.getBoundingClientRect();

    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    const fragment = document.createDocumentFragment();

    // Create the bright flash
    const flash = createExplosionElement(
        "explosion-flash",
        centerX,
        centerY
    );

    fragment.appendChild(flash);

    removeAfterAnimation(flash, FLASH_TIME);

    // Create colorful explosion particles
    for (let i = 0; i < PARTICLE_COUNT; i++) {
        const particle = createExplosionElement(
            "explosion-particle",
            centerX,
            centerY
        );

        const angle =
            (Math.PI * 2 * i) / PARTICLE_COUNT;

        const distance = 80 + Math.random() * 100;

        const x = Math.cos(angle) * distance;
        const y = Math.sin(angle) * distance;

        particle.style.setProperty("--x", `${x}px`);
        particle.style.setProperty("--y", `${y}px`);

        particle.style.setProperty(
            "--particle-color",
            PARTICLE_COLORS[i % PARTICLE_COLORS.length]
        );

        fragment.appendChild(particle);

        removeAfterAnimation(particle, PARTICLE_TIME);
    }

    document.body.appendChild(fragment);
}

// Delete a task with an explosion effect
function explodeTask(id, element, button) {
    const activeList = getActiveList();

    if (!activeList || deletingTasks.has(id)) {
        return;
    }

    // Remember which list owns the task
    const originalListId = activeList.id;

    deletingTasks.add(id);

    button.disabled = true;

    const reduceMotion = prefersReducedMotion();

    if (!reduceMotion) {
        createParticles(element);

        element.classList.add("exploding");
    }

    // Save the deletion immediately
    deleteTask(originalListId, id);

    updateTaskCounter();

    // Finish the visual animation
    const delay = reduceMotion ? 0 : EXPLOSION_TIME;

    setTimeout(() => {
        element.remove();

        deletingTasks.delete(id);
    }, delay);
}


/* ==================================================
   10. SAVED DATA VALIDATION
================================================== */

// Validate saved task data
function isValidTask(task) {
    return (
        task !== null &&
        typeof task === "object" &&
        typeof task.id === "string" &&
        typeof task.text === "string" &&
        typeof task.completed === "boolean"
    );
}

// Validate saved list data
function isValidList(list) {
    return (
        list !== null &&
        typeof list === "object" &&
        typeof list.id === "string" &&
        typeof list.name === "string" &&
        Array.isArray(list.tasks) &&
        list.tasks.every(isValidTask) &&
        Number.isSafeInteger(list.deletedCount) &&
        list.deletedCount >= 0
    );
}

// Check for duplicate IDs
function hasUniqueIds(items) {
    const ids = items.map(item => item.id);

    return new Set(ids).size === ids.length;
}

// Validate the entire collection of saved lists
function isValidSavedData(savedLists) {
    return (
        Array.isArray(savedLists) &&
        savedLists.length > 0 &&
        savedLists.every(isValidList) &&
        hasUniqueIds(savedLists) &&
        hasUniqueIds(
            savedLists.flatMap(list => list.tasks)
        )
    );
}


/* ==================================================
   11. LOCAL STORAGE
================================================== */

// Save all lists and the selected list
function saveTasks() {
    if (!storageWritable) {
        return;
    }

    try {
        localStorage.setItem(
            STORAGE_KEYS.lists,
            JSON.stringify(lists)
        );

        localStorage.setItem(
            STORAGE_KEYS.activeList,
            activeListId
        );

    } catch (error) {
        console.error("Could not save lists:", error);
    }
}

// Import data from the original single-list application
function migrateLegacyData() {
    const defaultList = createList(
        DEFAULT_LIST_NAME,
        DEFAULT_LIST_ID
    );

    const oldTasks = JSON.parse(
        localStorage.getItem(
            STORAGE_KEYS.legacyTasks
        ) || "[]"
    );

    const oldDeletedCount = Number(
        localStorage.getItem(
            STORAGE_KEYS.legacyDeletedCount
        )
    );

    if (
        !Array.isArray(oldTasks) ||
        !oldTasks.every(isValidTask) ||
        !hasUniqueIds(oldTasks)
    ) {
        throw new Error("Invalid legacy task data.");
    }

    defaultList.tasks = oldTasks;

    if (
        Number.isSafeInteger(oldDeletedCount) &&
        oldDeletedCount >= 0
    ) {
        defaultList.deletedCount = oldDeletedCount;
    }

    return [defaultList];
}

// Load saved application data
function loadTasks() {
    try {
        const savedLists = localStorage.getItem(
            STORAGE_KEYS.lists
        );

        if (savedLists === null) {
            lists = migrateLegacyData();

        } else {
            const parsedLists = JSON.parse(savedLists);

            if (!isValidSavedData(parsedLists)) {
                throw new Error("Invalid saved list data.");
            }

            lists = parsedLists;
        }

        const savedActiveId = localStorage.getItem(
            STORAGE_KEYS.activeList
        );

        const selectedList = lists.find(
            list => list.id === savedActiveId
        );

        activeListId = selectedList?.id ?? lists[0].id;

    } catch (error) {
        console.error("Could not load lists:", error);

        // Avoid overwriting existing saved information
        storageWritable = false;

        lists = [
            createList(
                DEFAULT_LIST_NAME,
                DEFAULT_LIST_ID
            )
        ];

        activeListId = DEFAULT_LIST_ID;

        window.alert(
            "Saved data could not be loaded. " +
            "Your original storage has been preserved. " +
            "Changes will not be saved during this session."
        );
    }
}


/* ==================================================
   12. APPLICATION UPDATES
================================================== */

// Save and refresh tasks
function updateTasks() {
    saveTasks();
    displayTasks();
}

// Save and refresh the entire application
function updateApp() {
    saveTasks();
    displayLists();
    displayTasks();
}


/* ==================================================
   13. EVENT LISTENERS
================================================== */

function registerEventListeners() {

    // Create new lists
    listForm.addEventListener("submit", addList);

    // Switch between lists
    listSelect.addEventListener("change", () => {
        switchList(listSelect.value);
    });

    // Clear list validation messages
    listInput.addEventListener("input", () => {
        clearError(listInput, listError);
    });

    // Add new tasks
    taskForm.addEventListener("submit", addTask);

    // Clear task validation messages
    taskInput.addEventListener("input", () => {
        clearError(taskInput, taskError);
    });
}


/* ==================================================
   14. START APPLICATION
================================================== */

function init() {
    loadTasks();

    registerEventListeners();

    updateApp();
}

init();
