document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const jsonInput = document.getElementById('jsonInput');
    const fileInput = document.getElementById('fileInput');
    const loadBtn = document.getElementById('loadBtn');
    const clearBtn = document.getElementById('clearBtn');
    const errorMessage = document.getElementById('error-message');
    
    const tableSection = document.getElementById('tableSection');
    const tableHead = document.getElementById('tableHead');
    const tableBody = document.getElementById('tableBody');
    const searchInput = document.getElementById('searchInput');
    const exportBtn = document.getElementById('exportBtn');
    const noResultsMessage = document.getElementById('no-results-message');
    const columnToggleBtn = document.getElementById('columnToggleBtn');
    const columnDropdown = document.getElementById('columnDropdown');

    // State
    let originalData = [];
    let tableKeys = [];
    let visibleKeys = new Set();

    // Events
    loadBtn.addEventListener('click', () => parseAndLoad(jsonInput.value));
    
    clearBtn.addEventListener('click', () => {
        jsonInput.value = '';
        hideError();
        hideTable();
        originalData = [];
    });

    fileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (event) => {
                jsonInput.value = event.target.result;
                parseAndLoad(event.target.result);
            };
            reader.readAsText(file);
        }
    });

    searchInput.addEventListener('input', (e) => {
        filterTable(e.target.value);
    });

    exportBtn.addEventListener('click', () => {
        exportData();
    });

    columnToggleBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        columnDropdown.classList.toggle('hidden');
    });

    document.addEventListener('click', (e) => {
        if (!columnToggleBtn.contains(e.target) && !columnDropdown.contains(e.target)) {
            columnDropdown.classList.add('hidden');
        }
    });

    function showError(msg) {
        errorMessage.textContent = msg;
        errorMessage.classList.remove('hidden');
    }

    function hideError() {
        errorMessage.classList.add('hidden');
    }

    function hideTable() {
        tableSection.classList.add('hidden');
        searchInput.value = '';
    }

    function showTable() {
        tableSection.classList.remove('hidden');
    }

    function parseAndLoad(rawText) {
        hideError();
        if (!rawText.trim()) {
            showError("Please enter some JSON data.");
            return;
        }

        try {
            const parsed = JSON.parse(rawText);
            
            // Ensure array of objects
            if (!Array.isArray(parsed)) {
                // Wrap in array if single object
                if (typeof parsed === 'object' && parsed !== null) {
                    originalData = [parsed];
                } else {
                    throw new Error("Data must be a JSON array of objects or a single JSON object.");
                }
            } else {
                originalData = parsed;
            }

            if (originalData.length === 0) {
                showError("The JSON array is empty.");
                hideTable();
                return;
            }

            // Extract all unique keys across all objects for table headers
            const keySet = new Set();
            originalData.forEach(obj => {
                if (obj && typeof obj === 'object') {
                    Object.keys(obj).forEach(k => keySet.add(k));
                }
            });
            tableKeys = Array.from(keySet);

            if (tableKeys.length === 0) {
                showError("Objects do not contain any properties.");
                return;
            }

            visibleKeys = new Set(tableKeys);
            renderColumnDropdown();

            renderTableHeaders();
            renderTableBody(originalData);
            showTable();
            searchInput.value = ''; // reset search

        } catch (e) {
            showError("Invalid JSON: " + e.message);
            hideTable();
        }
    }

    function renderColumnDropdown() {
        columnDropdown.innerHTML = '';
        tableKeys.forEach(key => {
            const label = document.createElement('label');
            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.checked = visibleKeys.has(key);
            checkbox.addEventListener('change', (e) => {
                if (e.target.checked) {
                    visibleKeys.add(key);
                } else {
                    if (visibleKeys.size === 1) {
                        e.target.checked = true;
                        return;
                    }
                    visibleKeys.delete(key);
                }
                renderTableHeaders();
                filterTable(searchInput.value); 
            });
            label.appendChild(checkbox);
            label.appendChild(document.createTextNode(' ' + key));
            columnDropdown.appendChild(label);
        });
    }

    function renderTableHeaders() {
        tableHead.innerHTML = '';
        const tr = document.createElement('tr');
        tableKeys.filter(k => visibleKeys.has(k)).forEach(key => {
            const th = document.createElement('th');
            th.textContent = key;
            tr.appendChild(th);
        });
        tableHead.appendChild(tr);
    }

    function renderTableBody(dataArray) {
        tableBody.innerHTML = '';
        
        if (dataArray.length === 0) {
            noResultsMessage.classList.remove('hidden');
            document.getElementById('jsonTable').classList.add('hidden');
            return;
        } else {
            noResultsMessage.classList.add('hidden');
            document.getElementById('jsonTable').classList.remove('hidden');
        }

        dataArray.forEach((rowObj) => {
            const tr = document.createElement('tr');
            // Find the index in the original data to ensure edits modify the true state
            const refIndex = originalData.indexOf(rowObj);
            tr.dataset.refIndex = refIndex;

            tableKeys.filter(k => visibleKeys.has(k)).forEach(key => {
                const td = document.createElement('td');
                let cellValue = rowObj[key] !== undefined ? rowObj[key] : '';
                
                // Handle nested objects by stringifying as per user request
                let displayValue = '';
                if (typeof cellValue === 'object' && cellValue !== null) {
                    displayValue = JSON.stringify(cellValue);
                } else {
                    displayValue = String(cellValue);
                }
                
                td.textContent = displayValue;
                td.setAttribute('contenteditable', 'true');
                td.dataset.key = key;
                td.title = "Click to edit"; // Tooltip
                
                // Event listener on blur to save edits
                td.addEventListener('blur', (e) => handleCellEdit(e, refIndex, key));
                // Event listener for Enter to trigger blur instead of newline
                td.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        e.target.blur();
                    }
                });

                tr.appendChild(td);
            });
            tableBody.appendChild(tr);
        });
    }

    function handleCellEdit(e, refIndex, key) {
        let newValueStr = e.target.textContent;
        const obj = originalData[refIndex];

        // Ensure we handle edge cases if obj somehow doesn't exist
        if (!obj) return;

        let finalValue = newValueStr;
        
        // Try to infer type
        if (newValueStr === '') {
            finalValue = '';
        } else if (newValueStr === 'null') {
            finalValue = null;
        } else if (newValueStr === 'true') {
            finalValue = true;
        } else if (newValueStr === 'false') {
            finalValue = false;
        } else if (!isNaN(Number(newValueStr)) && newValueStr.trim() !== '') {
            finalValue = Number(newValueStr);
        } else {
            // Check if it's a stringified JSON object/array
            try {
                const parsed = JSON.parse(newValueStr);
                if (typeof parsed === 'object' && parsed !== null) {
                    finalValue = parsed;
                }
            } catch (err) {
                // Keep as string if it doesn't parse
                finalValue = newValueStr;
            }
        }

        // Check if value actually changed
        let isDifferent = false;
        if (typeof obj[key] === 'object' && obj[key] !== null) {
             isDifferent = JSON.stringify(obj[key]) !== JSON.stringify(finalValue);
        } else {
             isDifferent = obj[key] !== finalValue;
        }

        if (isDifferent) {
            obj[key] = finalValue;
            // Visual feedback
            e.target.style.transition = 'none';
            e.target.style.backgroundColor = 'rgba(46, 160, 67, 0.4)';
            setTimeout(() => {
                e.target.style.transition = 'background-color 0.5s ease';
                e.target.style.backgroundColor = '';
            }, 50);
            
            // Re-apply filter if active so we don't lose the row if it still matches
            // but if we are editing we probably don't want the row to suddenly disappear immediately,
            // so we don't automatically refilter on blur unless deemed strictly necessary.
        } else {
            // Revert formatting if it was modified with spaces etc but parsed to same object
            if (typeof obj[key] === 'object' && obj[key] !== null) {
                e.target.textContent = JSON.stringify(obj[key]);
            }
        }
    }

    function filterTable(query) {
        if (!query) {
            renderTableBody(originalData);
            return;
        }

        const lowerQuery = query.toLowerCase();
        const filtered = originalData.filter(obj => {
            return tableKeys.some(key => {
                let cellValue = obj[key] !== undefined ? obj[key] : '';
                let stringVal = '';
                if (typeof cellValue === 'object' && cellValue !== null) {
                    stringVal = JSON.stringify(cellValue);
                } else {
                    stringVal = String(cellValue);
                }
                return stringVal.toLowerCase().includes(lowerQuery);
            });
        });

        renderTableBody(filtered);
    }

    function exportData() {
        const jsonStr = JSON.stringify(originalData, null, 2);
        
        // Use clipboard API
        if (navigator.clipboard) {
            navigator.clipboard.writeText(jsonStr).then(() => {
                showExportSuccess();
            }).catch(err => {
                fallbackExport(jsonStr);
            });
        } else {
            fallbackExport(jsonStr);
        }
    }

    function showExportSuccess() {
        const originalText = exportBtn.textContent;
        exportBtn.textContent = 'Copied!';
        exportBtn.classList.replace('btn-success', 'btn-primary');
        setTimeout(() => {
            exportBtn.textContent = originalText;
            exportBtn.classList.replace('btn-primary', 'btn-success');
        }, 2000);
    }

    function fallbackExport(text) {
        // Fallback for older browsers or insecure contexts
        const textArea = document.createElement("textarea");
        textArea.value = text;
        
        // Avoid scrolling to bottom
        textArea.style.top = "0";
        textArea.style.left = "0";
        textArea.style.position = "fixed";

        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();

        try {
            const successful = document.execCommand('copy');
            if (successful) showExportSuccess();
        } catch (err) {
            console.error('Fallback: Oops, unable to copy', err);
            // If even fallback fails, let's just update the input area with latest JSON
            jsonInput.value = text;
            alert('Could not copy to clipboard. The updated JSON has been placed in the input text block.');
        }

        document.body.removeChild(textArea);
    }
});
