import { useEffect, useMemo, useState } from "react";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

function App() {
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState([]);
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetch(`${API_URL}/api/products`)
      .then((res) => res.json())
      .then((data) => setProducts(data))
      .catch(() => setMessage("Erreur: impossible de charger les produits."));
  }, []);

  const total = useMemo(() => {
    return cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  }, [cart]);

  function addToCart(product) {
    setCart((prev) => {
      const exists = prev.find((p) => p.id === product.id);
      if (exists) {
        return prev.map((p) =>
          p.id === product.id ? { ...p, quantity: p.quantity + 1 } : p
        );
      }
      return [...prev, { ...product, quantity: 1 }];
    });
  }

  function changeQty(productId, delta) {
    setCart((prev) =>
      prev
        .map((p) =>
          p.id === productId ? { ...p, quantity: p.quantity + delta } : p
        )
        .filter((p) => p.quantity > 0)
    );
  }

  async function submitOrder() {
    setMessage("");
    if (!name.trim()) {
      setMessage("Veuillez saisir votre nom.");
      return;
    }
    if (cart.length === 0) {
      setMessage("Panier vide.");
      return;
    }

    const payload = {
      customer_name: name,
      items: cart.map((item) => ({
        product_id: item.id,
        quantity: item.quantity
      }))
    };

    try {
      const response = await fetch(`${API_URL}/api/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const data = await response.json();
      if (!response.ok) {
        setMessage(data.error || "Erreur lors de la commande.");
        return;
      }

      setMessage(`Commande #${data.order_id} validée. Total: ${data.total_amount.toFixed(2)} €`);
      setCart([]);
      setName("");
    } catch {
      setMessage("Backend indisponible.");
    }
  }

  return (
    <div className="app">
      <header>
        <h1>Mini E-commerce</h1>
        <p>React + Python + MySQL</p>
      </header>

      <main className="layout">
        <section>
          <h2>Produits</h2>
          <div className="grid">
            {products.map((product) => (
              <article key={product.id} className="card">
                <img src={product.image_url} alt={product.name} />
                <h3>{product.name}</h3>
                <p>{product.description}</p>
                <div className="row">
                  <strong>{product.price.toFixed(2)} €</strong>
                  <button onClick={() => addToCart(product)}>Ajouter</button>
                </div>
              </article>
            ))}
          </div>
        </section>

        <aside>
          <h2>Panier</h2>
          {cart.length === 0 && <p>Aucun produit.</p>}
          {cart.map((item) => (
            <div className="cart-item" key={item.id}>
              <div>
                <strong>{item.name}</strong>
                <p>{item.price.toFixed(2)} €</p>
              </div>
              <div className="qty">
                <button onClick={() => changeQty(item.id, -1)}>-</button>
                <span>{item.quantity}</span>
                <button onClick={() => changeQty(item.id, 1)}>+</button>
              </div>
            </div>
          ))}

          <h3>Total: {total.toFixed(2)} €</h3>

          <input
            type="text"
            placeholder="Votre nom"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button className="order-btn" onClick={submitOrder}>
            Valider la commande
          </button>
          {message && <p className="message">{message}</p>}
        </aside>
      </main>
    </div>
  );
}

export default App;
