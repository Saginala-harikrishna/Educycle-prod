
const form = document.getElementById("listing-form");
const imageInput = document.getElementById("images");
const preview = document.getElementById("image-preview");
const imageCount = document.getElementById("image-count");
const listingType = document.getElementById("listing_type");
const priceInput = document.getElementById("price");
const priceHelp = document.getElementById("price-help");
const submitButton = document.getElementById("submit-button");
const resultBox = document.getElementById("result");
const resultTitle = document.getElementById("result-title");
const resultBody = document.getElementById("result-body");

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

let previewUrls = [];

function showResult(title, data, success) {
    resultBox.hidden = false;
    resultBox.className = `result ${success ? "success" : "error"}`;
    resultTitle.textContent = title;
    resultBody.textContent =
        typeof data === "string" ? data : JSON.stringify(data, null, 2);

    resultBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function clearPreview() {
    for (const url of previewUrls) {
        URL.revokeObjectURL(url);
    }

    previewUrls = [];
    preview.replaceChildren();
}

listingType.addEventListener("change", () => {
    const isFree = listingType.value === "free";

    if (isFree) {
        priceInput.value = "0";
        priceInput.readOnly = true;
        priceHelp.textContent = "Free listings must have a price of ₹0.";
    } else {
        priceInput.readOnly = false;
        priceHelp.textContent = "Enter the asking price.";
    }
});

imageInput.addEventListener("change", () => {
    clearPreview();

    const files = Array.from(imageInput.files);
    imageCount.textContent = `${files.length} image(s) selected.`;

    if (files.length < 1 || files.length > 3) {
        imageCount.textContent = "Please select between 1 and 3 images.";
        imageCount.style.color = "#d92d20";
    } else {
        imageCount.style.color = "";
    }

    for (const file of files) {
        if (!ALLOWED_TYPES.includes(file.type)) {
            imageCount.textContent =
                `${file.name}: choose a JPEG, PNG or WebP image.`;
            imageCount.style.color = "#d92d20";
            continue;
        }

        if (file.size > MAX_IMAGE_SIZE) {
            imageCount.textContent =
                `${file.name}: the image exceeds the 5 MB limit.`;
            imageCount.style.color = "#d92d20";
            continue;
        }

        const url = URL.createObjectURL(file);
        previewUrls.push(url);

        const item = document.createElement("div");
        item.className = "preview-item";

        const img = document.createElement("img");
        img.src = url;
        img.alt = file.name;

        const name = document.createElement("div");
        name.className = "preview-name";
        name.textContent = file.name;

        item.append(img, name);
        preview.appendChild(item);
    }
});

form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const files = Array.from(imageInput.files);
    const token = document.getElementById("access-token").value.trim();
    const categoryValue = document.getElementById("category_id").value.trim();

    if (!token) {
        showResult("Authentication required", "Enter your JWT access token.", false);
        return;
    }

    if (files.length < 1 || files.length > 3) {
        showResult("Check your images", "Select between 1 and 3 images.", false);
        return;
    }

    const invalidFile = files.find(
        (file) =>
            !ALLOWED_TYPES.includes(file.type) ||
            file.size === 0 ||
            file.size > MAX_IMAGE_SIZE
    );

    if (invalidFile) {
        showResult(
            "Invalid image",
            `${invalidFile.name} must be a non-empty JPEG, PNG or WebP file no larger than 5 MB.`,
            false
        );
        return;
    }

    if (categoryValue && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(categoryValue)) {
        showResult(
            "Invalid category ID",
            "Enter a valid category UUID or leave the field empty.",
            false
        );
        return;
    }

    const data = new FormData();
    data.append("title", form.elements.title.value.trim());
    data.append("description", form.elements.description.value);
    data.append("price", listingType.value === "free" ? "0" : priceInput.value);
    data.append("listing_type", listingType.value);
    data.append("item_condition", form.elements.item_condition.value);

    if (categoryValue) {
        data.append("category_id", categoryValue);
    }

    for (const file of files) {
        // Append the File object itself, not its local path.
        data.append("images", file, file.name);
    }

    submitButton.disabled = true;
    submitButton.textContent = "Uploading images…";

    try {
        const response = await fetch("/listings/", {
            method: "POST",
            headers: {
                Authorization: `Bearer ${token}`,
            },
            body: data,
        });

        const responseText = await response.text();
        let responseData;

        try {
            responseData = JSON.parse(responseText);
        } catch {
            responseData = responseText;
        }

        if (!response.ok) {
            showResult(
                `Listing creation failed (${response.status})`,
                responseData,
                false
            );
            return;
        }

        showResult("Listing created successfully!", responseData, true);
        form.reset();
        priceInput.readOnly = false;
        priceHelp.textContent = "Enter the asking price.";
        clearPreview();
        imageCount.textContent = "No images selected.";
    } catch (error) {
        showResult(
            "Could not connect to EduCycle",
            error.message || "Check that the FastAPI server is running.",
            false
        );
    } finally {
        submitButton.disabled = false;
        submitButton.innerHTML = 'Create listing <span aria-hidden="true">→</span>';
    }
});
