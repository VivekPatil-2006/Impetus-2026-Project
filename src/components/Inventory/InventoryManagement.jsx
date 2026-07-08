import React, { useEffect, useState } from "react";
import { inventoryApi } from "../../api/api";
import "./InventoryManagement.css";

const toDisplayImageSrc = (value) => {
  if (!value || typeof value !== "string") return "";
  const raw = value.trim();
  if (!raw) return "";
  if (raw.startsWith("data:image/")) return raw;
  if (raw.startsWith("http://") || raw.startsWith("https://") || raw.startsWith("blob:")) return raw;
  if (raw.startsWith("iVBOR")) return `data:image/png;base64,${raw}`;
  if (raw.startsWith("/9j/")) return `data:image/jpeg;base64,${raw}`;
  if (raw.startsWith("R0lGOD")) return `data:image/gif;base64,${raw}`;
  if (raw.startsWith("UklGR")) return `data:image/webp;base64,${raw}`;
  return `data:image/jpeg;base64,${raw}`;
};

const iconForItem = (name = "") => {
  const value = String(name).toLowerCase();
  if (value.includes("bin")) return "fas fa-trash-alt";
  if (value.includes("recycl")) return "fas fa-recycle";
  if (value.includes("glove")) return "fas fa-hand-paper";
  if (value.includes("bag")) return "fas fa-shopping-bag";
  if (value.includes("gps") || value.includes("tracker")) return "fas fa-satellite-dish";
  if (value.includes("uniform") || value.includes("vest")) return "fas fa-vest";
  return "fas fa-box";
};

const InventoryManagement = () => {
  const [items, setItems] = useState([]);
  const [newItem, setNewItem] = useState({
    title: "",
    description: "",
    stock: "",
    image_url: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const fetchItems = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await inventoryApi.list();
      setItems(response.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
  }, []);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setNewItem((prev) => ({ ...prev, [name]: value }));
  };

  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) {
      setNewItem((prev) => ({ ...prev, image_url: "" }));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const base64DataUrl = typeof reader.result === "string" ? reader.result : "";
      setNewItem((prev) => ({ ...prev, image_url: base64DataUrl }));
    };
    reader.onerror = () => setError("Failed to read selected image file.");
    reader.readAsDataURL(file);
  };

  const handleAddItem = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    try {
      await inventoryApi.create({
        title: newItem.title,
        description: newItem.description,
        stock: Number(newItem.stock || 0),
        image_url: newItem.image_url || undefined,
      });

      setNewItem({ title: "", description: "", stock: "", image_url: "" });
      setSuccess("Inventory item added.");
      await fetchItems();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRemoveItem = async (id) => {
    setError("");
    setSuccess("");
    try {
      await inventoryApi.remove(id);
      setSuccess("Inventory item removed.");
      await fetchItems();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="inventory-page">
      {error && <div className="inventory-error-banner">{error}</div>}
      {success && <div className="inventory-success-banner">{success}</div>}

      <div className="inventory-layout">
        <section className="inventory-form-card">
          <h3>Add New Item</h3>
          <form onSubmit={handleAddItem} className="inventory-form">
            <label htmlFor="title">Component Title</label>
            <input
              type="text"
              id="title"
              name="title"
              placeholder="Enter title"
              value={newItem.title}
              onChange={handleInputChange}
              required
            />

            <label htmlFor="description">Description</label>
            <input
              type="text"
              id="description"
              name="description"
              placeholder="Enter description"
              value={newItem.description}
              onChange={handleInputChange}
              required
            />

            <label htmlFor="stock">Stock</label>
            <input
              type="number"
              id="stock"
              name="stock"
              placeholder="Enter stock"
              value={newItem.stock}
              onChange={handleInputChange}
              min="0"
              required
            />

            <label htmlFor="image_file">Upload Image (optional)</label>
            <input
              type="file"
              id="image_file"
              accept="image/*"
              onChange={handleImageUpload}
            />

            <button type="submit" className="inventory-add-btn" disabled={loading}>
              <i className="fas fa-plus" /> {loading ? "Adding..." : "Add to Inventory"}
            </button>
          </form>
        </section>

        {items.length === 0 ? (
          <section className="inventory-empty-card">
            No inventory items found. Add your first item using the form.
          </section>
        ) : (
          <section className="inventory-cards-grid">
            {items.map((item) => (
              <article key={item.id} className="inventory-item-card">
                <div className="inventory-item-icon-wrap">
                  {toDisplayImageSrc(item.image_url) ? (
                    <img
                      src={toDisplayImageSrc(item.image_url)}
                      alt={item.title || "Inventory item"}
                      className="inventory-item-image"
                    />
                  ) : (
                    <i className={`inventory-item-icon ${iconForItem(item.title)}`} />
                  )}
                </div>

                <h4>{item.title || "Inventory Item"}</h4>
                <p>{item.description || "No description available."}</p>

                <div className="inventory-item-meta">Stock: {item.stock ?? 0}</div>

                <button className="inventory-remove-btn" type="button" onClick={() => handleRemoveItem(item.id)}>
                  <i className="far fa-trash-alt" /> Remove
                </button>
              </article>
            ))}
          </section>
        )}
      </div>
    </div>
  );
};

export default InventoryManagement;
