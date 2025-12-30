/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// Define the structure for a history item
interface GenerationParameters {
    era: string;
    formFactor: string;
    material: string;
    style: string;
    color: string;
    feature: string;
    animationStyle: string;
    accessories: string[];
}

interface HistoryItem {
    imageUrl: string;
    caption: string;
    parameters: GenerationParameters;
}

// State for generation history
const HISTORY_STORAGE_KEY = 'consoleGeneratorHistory';
let generationHistory: HistoryItem[] = [];
const MAX_HISTORY_ITEMS = 8;

// Get all interactive elements from the DOM
const eraSelect = document.getElementById('era-select') as HTMLSelectElement;
const formFactorSelect = document.getElementById('form-factor-select') as HTMLSelectElement;
const materialSelect = document.getElementById('material-select') as HTMLSelectElement;
const styleSelect = document.getElementById('style-select') as HTMLSelectElement;
const colorInput = document.getElementById('color-input') as HTMLInputElement;
const colorHexInput = document.getElementById('color-hex-input') as HTMLInputElement;
const featureInput = document.getElementById('feature-input') as HTMLInputElement;
const animationStyleSelect = document.getElementById('animation-style-select') as HTMLSelectElement;
const accessoriesGroup = document.getElementById('accessories-group') as HTMLDivElement;
const generateBtn = document.getElementById('generate-btn') as HTMLButtonElement;
const randomizeBtn = document.getElementById('randomize-btn') as HTMLButtonElement;
const screenContent = document.getElementById('screen-content') as HTMLDivElement;
const historyGrid = document.getElementById('history-grid') as HTMLDivElement;
const clearHistoryBtn = document.getElementById('clear-history-btn') as HTMLButtonElement;

const saveHistoryToStorage = () => {
    try {
        localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(generationHistory));
    } catch (error) {
        console.error("Failed to save history to local storage:", error);
    }
};

const loadHistoryFromStorage = () => {
    try {
        const storedHistory = localStorage.getItem(HISTORY_STORAGE_KEY);
        if (storedHistory) {
            generationHistory = JSON.parse(storedHistory);
        }
    } catch (error) {
        console.error("Failed to load history from local storage:", error);
        generationHistory = []; // Reset if data is corrupt
    }
};


const setLoadingState = (isLoading: boolean) => {
    generateBtn.disabled = isLoading;
    randomizeBtn.disabled = isLoading;

    if (isLoading) {
        generateBtn.textContent = 'Generating...';
        screenContent.innerHTML = '<div class="spinner"></div>';
    } else {
        generateBtn.textContent = 'Generate';
    }
};

const displayResult = (content: HTMLElement | string) => {
    screenContent.innerHTML = '';
    if (typeof content === 'string') {
        screenContent.innerHTML = `<p class="error">${content}</p>`;
    } else {
        screenContent.appendChild(content);
    }
};

// Function to clear old content and prepare for new generation
const prepareForGeneration = () => {
    screenContent.innerHTML = '';
};

const renderHistory = () => {
    historyGrid.innerHTML = '';
    if (generationHistory.length === 0) {
        historyGrid.innerHTML = `<p class="placeholder small">Your generated consoles will appear here.</p>`;
        return;
    }

    // Newest first
    const reversedHistory = [...generationHistory].reverse();

    reversedHistory.forEach(item => {
        const historyItemElement = document.createElement('div');
        historyItemElement.classList.add('history-item');
        historyItemElement.style.backgroundImage = `url(${item.imageUrl})`;
        historyItemElement.setAttribute('role', 'button');
        historyItemElement.setAttribute('tabindex', '0');
        historyItemElement.setAttribute('aria-label', 'View this generated console');

        historyItemElement.addEventListener('click', () => displayFromHistory(item));
        historyItemElement.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                displayFromHistory(item);
            }
        });
        historyGrid.appendChild(historyItemElement);
    });
}

const displayFromHistory = (item: HistoryItem) => {
    // Restore the main display
    screenContent.innerHTML = '';
    
    const image = document.createElement('img');
    image.src = item.imageUrl;
    image.alt = `Generated image of a ${item.parameters.style} ${item.parameters.era} console`;
    if (item.parameters.animationStyle && item.parameters.animationStyle !== 'none') {
        image.classList.add(`animation-${item.parameters.animationStyle}`);
    }

    const captionElement = document.createElement('p');
    captionElement.textContent = item.caption;
    captionElement.classList.add('console-caption');

    const downloadBtn = document.createElement('a');
    downloadBtn.href = item.imageUrl;
    downloadBtn.download = 'generated-console.jpg';
    downloadBtn.textContent = 'Download Image';
    downloadBtn.classList.add('download-btn');

    screenContent.appendChild(image);
    screenContent.appendChild(captionElement);
    screenContent.appendChild(downloadBtn);

    // Restore the form settings
    eraSelect.value = item.parameters.era;
    formFactorSelect.value = item.parameters.formFactor;
    materialSelect.value = item.parameters.material;
    styleSelect.value = item.parameters.style;
    colorInput.value = item.parameters.color;
    colorHexInput.value = item.parameters.color;
    featureInput.value = item.parameters.feature;
    animationStyleSelect.value = item.parameters.animationStyle;

    const allCheckboxes = accessoriesGroup.querySelectorAll<HTMLInputElement>('input[type="checkbox"]');
    allCheckboxes.forEach(cb => {
        cb.checked = item.parameters.accessories.includes(cb.value);
    });
};


const generateConsole = async () => {
    if (generateBtn.disabled) return;
    prepareForGeneration();
    setLoadingState(true);

    const eraPromptValue = eraSelect.value;
    const formFactor = formFactorSelect.value;
    const material = materialSelect.value;
    const style = styleSelect.value;
    const color = colorInput.value;
    const feature = featureInput.value || 'standard design';
    const animationStyle = animationStyleSelect.value;
    const eraText = eraSelect.options[eraSelect.selectedIndex].text;
    const animationStyleText = animationStyleSelect.options[animationStyleSelect.selectedIndex].text;

    const accessoryCheckboxes = accessoriesGroup.querySelectorAll<HTMLInputElement>('input[type="checkbox"]:checked');
    const selectedAccessoryValues = Array.from(accessoryCheckboxes).map(cb => cb.value);
    const selectedAccessoryLabels = Array.from(accessoryCheckboxes).map(cb => {
        const label = document.querySelector(`label[for="${cb.id}"]`);
        return label ? label.textContent : '';
    });

    let accessoriesImagePrompt = '';
    if (selectedAccessoryValues.length > 0) {
        const accessoryList = [...selectedAccessoryLabels];
        if (accessoryList.length === 1) {
            accessoriesImagePrompt = ` It is shown with its matching ${accessoryList[0]}.`;
        } else {
            const lastAccessory = accessoryList.pop();
            accessoriesImagePrompt = ` It is shown with its matching ${accessoryList.join(', ')}, and ${lastAccessory}.`;
        }
    }
    
    let animationImagePrompt = '';
    if (animationStyle !== 'none') {
        switch (animationStyle) {
            case 'subtle-glow':
                animationImagePrompt = ' It has a subtle, ambient glow emanating from its vents or logo.';
                break;
            case 'pulsing-lights':
                animationImagePrompt = ' It is designed with integrated LED strips that look like they can pulse with light.';
                break;
            case 'spinning-logo':
                animationImagePrompt = ' It features a central logo that appears to be designed to spin or levitate.';
                break;
        }
    }

    const accessoriesCaptionString = selectedAccessoryLabels.length > 0 ? selectedAccessoryLabels.join(', ') : 'None';

    const imagePrompt = `A professional, high-resolution product photograph of a fictional ${style} ${formFactor} from the ${eraPromptValue}. The console is made primarily of ${material}. Its main color is ${color}, and it features a unique design element: ${feature}.${animationImagePrompt}${accessoriesImagePrompt} The console and any accessories are displayed on a clean, minimalist background. Realistic lighting, sharp focus, 8k.`;
    const captionPrompt = `Write a short, punchy marketing description for a fictional video game console. Be creative and evocative. Here are its characteristics: Era: ${eraText}, Form Factor: ${formFactor}, Material: ${material}, Style: ${style}, Primary Color: ${color}, Unique Feature: ${feature}, Animation Style: ${animationStyleText}, Accessories: ${accessoriesCaptionString}.`;

    try {
        // Generate Image
        const imageResponse = await ai.models.generateImages({
            model: 'imagen-4.0-generate-001',
            prompt: imagePrompt,
            config: {
                numberOfImages: 1,
                outputMimeType: 'image/jpeg',
                aspectRatio: '16:9',
            },
        });

        const base64ImageBytes: string = imageResponse.generatedImages[0].image.imageBytes;
        const imageUrl = `data:image/jpeg;base64,${base64ImageBytes}`;

        // Generate Caption
        const captionResponse = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: captionPrompt
        });
        const captionText = captionResponse.text;

        const image = document.createElement('img');
        image.src = imageUrl;
        image.alt = `Generated image of a ${style} ${eraText} ${formFactor}`;
        if (animationStyle !== 'none') {
            image.classList.add(`animation-${animationStyle}`);
        }
        
        const captionElement = document.createElement('p');
        captionElement.textContent = captionText;
        captionElement.classList.add('console-caption');

        const downloadBtn = document.createElement('a');
        downloadBtn.href = imageUrl;
        downloadBtn.download = 'generated-console.jpg';
        downloadBtn.textContent = 'Download Image';
        downloadBtn.classList.add('download-btn');

        image.onload = () => {
            setLoadingState(false);
            // Clear spinner before showing result
            screenContent.innerHTML = '';
            screenContent.appendChild(image);
            screenContent.appendChild(captionElement);
            screenContent.appendChild(downloadBtn);

            // Add to history
            const newHistoryItem: HistoryItem = {
                imageUrl,
                caption: captionText,
                parameters: {
                    era: eraPromptValue,
                    formFactor,
                    material,
                    style,
                    color,
                    feature,
                    animationStyle,
                    accessories: selectedAccessoryValues,
                }
            };
            generationHistory.push(newHistoryItem);
            if (generationHistory.length > MAX_HISTORY_ITEMS) {
                generationHistory.shift();
            }
            saveHistoryToStorage();
            renderHistory();
        };
        image.onerror = () => {
            setLoadingState(false);
            displayResult('Failed to load the generated image.');
        }

    } catch (error) {
        console.error(error);
        setLoadingState(false);
        displayResult('An error occurred during image generation. Please try again.');
    }
};

// Fix: Add a trailing comma to the generic type parameter `<T,>` to disambiguate from JSX in a .tsx file.
const getRandomOption = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

const randomizeOptions = () => {
    // Randomize select dropdowns
    const selects = [eraSelect, formFactorSelect, materialSelect, styleSelect, animationStyleSelect];
    selects.forEach(select => {
        const options = Array.from(select.options);
        select.value = getRandomOption(options).value;
    });

    // Randomize color with hex codes
    const randomColors = ["#2d3436", "#8e44ad", "#e67e22", "#27ae60", "#f1c40f", "#e74c3c", "#ffffff"];
    const randomHex = getRandomOption(randomColors);
    colorInput.value = randomHex;
    colorHexInput.value = randomHex;

    // Randomize features
    const randomFeatures = ["glowing circuit patterns", "a built-in holographic projector", "liquid cooling tubes visible", "a detachable modular controller", "organic, curved ergonomics", "floating components"];
    featureInput.value = getRandomOption(randomFeatures);

    // Randomize accessories
    const accessories = accessoriesGroup.querySelectorAll<HTMLInputElement>('input[type="checkbox"]');
    accessories.forEach(checkbox => {
        checkbox.checked = Math.random() > 0.5;
    });
};

const clearHistory = () => {
    generationHistory = [];
    saveHistoryToStorage();
    renderHistory();
};

// Sync color picker and hex input field
const syncColorInputs = (event: Event) => {
    const target = event.target as HTMLInputElement;
    if (target.id === 'color-input') {
        colorHexInput.value = target.value;
    } else if (target.id === 'color-hex-input') {
        // Basic validation for hex code format
        if (/^#[0-9a-f]{6}$/i.test(target.value)) {
            colorInput.value = target.value;
        }
    }
};

// Initial App Setup
const init = () => {
    colorInput.addEventListener('input', syncColorInputs);
    colorHexInput.addEventListener('input', syncColorInputs);
    generateBtn.addEventListener('click', generateConsole);
    randomizeBtn.addEventListener('click', randomizeOptions);
    clearHistoryBtn.addEventListener('click', clearHistory);

    loadHistoryFromStorage();
    renderHistory();
};

init();
