import { useEffect, useMemo, useState } from "react";
import { Link, Route, Routes, useNavigate, useParams, useLocation } from "react-router-dom";
import {
  ArrowLeft, ChevronRight, Clock3, Heart, Home, MapPin, Menu, Minus, Plus,
  Search, ShoppingCart, Star, Trash2, UserRound, X, CheckCircle2
} from "lucide-react";
import { banners, categories, products } from "./data/products";

const money = (value) => `₹${value.toLocaleString("en-IN")}`;

function App() {
  const [cart, setCart] = useState(() => JSON.parse(localStorage.getItem("qc-cart") || "{}"));
  const [favorites, setFavorites] = useState(() => JSON.parse(localStorage.getItem("qc-favorites") || "[]"));
  const [address, setAddress] = useState("Rasapudipalem, Visakhapatnam");

  useEffect(() => localStorage.setItem("qc-cart", JSON.stringify(cart)), [cart]);
  useEffect(() => localStorage.setItem("qc-favorites", JSON.stringify(favorites)), [favorites]);

  const cartCount = Object.values(cart).reduce((sum, qty) => sum + qty, 0);

  const addToCart = (id) => setCart((current) => ({ ...current, [id]: (current[id] || 0) + 1 }));
  const removeFromCart = (id) => setCart((current) => {
    const next = { ...current };
    if (!next[id]) return next;
    next[id] -= 1;
    if (next[id] <= 0) delete next[id];
    return next;
  });
  const clearCart = () => setCart({});
  const toggleFavorite = (id) => setFavorites((current) =>
    current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
  );

  return (
    <div className="app-shell">
      <Header cartCount={cartCount} address={address} />
      <main>
        <Routes>
          <Route path="/" element={<HomePage cart={cart} addToCart={addToCart} removeFromCart={removeFromCart} favorites={favorites} toggleFavorite={toggleFavorite} />} />
          <Route path="/products" element={<ProductsPage cart={cart} addToCart={addToCart} removeFromCart={removeFromCart} favorites={favorites} toggleFavorite={toggleFavorite} />} />
          <Route path="/product/:id" element={<ProductPage cart={cart} addToCart={addToCart} removeFromCart={removeFromCart} favorites={favorites} toggleFavorite={toggleFavorite} />} />
          <Route path="/cart" element={<CartPage cart={cart} addToCart={addToCart} removeFromCart={removeFromCart} clearCart={clearCart} />} />
          <Route path="/checkout" element={<CheckoutPage cart={cart} clearCart={clearCart} address={address} setAddress={setAddress} />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/profile" element={<ProfilePage address={address} setAddress={setAddress} />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <MobileNav cartCount={cartCount} />
    </div>
  );
}

function Header({ cartCount, address }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const submit = (event) => {
    event.preventDefault();
    navigate(`/products?q=${encodeURIComponent(query)}`);
  };

  return (
    <header className="header">
      <div className="header-inner">
        <Link to="/" className="brand">
          <span className="brand-mark">Q</span>
          <span>Quick<span>Cart</span></span>
        </Link>
        <button className="location-button" onClick={() => navigate("/profile")}>
          <MapPin size={18} />
          <span><small>DELIVER TO</small>{address}</span>
          <ChevronRight size={16} />
        </button>
        <form className="search" onSubmit={submit}>
          <Search size={19} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search for products, brands and more" />
        </form>
        <nav className="desktop-nav">
          <Link to="/orders"><Clock3 size={18} />Orders</Link>
          <Link to="/profile"><UserRound size={18} />Account</Link>
          <Link className="cart-link" to="/cart"><ShoppingCart size={19} />Cart {cartCount > 0 && <b>{cartCount}</b>}</Link>
        </nav>
        <button className="mobile-menu"><Menu size={22} /></button>
      </div>
    </header>
  );
}

function HomePage({ cart, addToCart, removeFromCart, favorites, toggleFavorite }) {
  const [banner, setBanner] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setBanner((value) => (value + 1) % banners.length), 5000);
    return () => clearInterval(timer);
  }, []);

  return (
    <>
      <section className="hero container">
        <div className="hero-copy">
          <span className="eyebrow">{banners[banner].badge}</span>
          <h1>{banners[banner].title}</h1>
          <p>{banners[banner].subtitle}</p>
          <Link to="/products" className="primary-button">Shop now <ChevronRight size={18} /></Link>
          <div className="hero-dots">
            {banners.map((_, index) => <button key={index} className={index === banner ? "active" : ""} onClick={() => setBanner(index)} />)}
          </div>
        </div>
        <div className="hero-art">
          <div className="delivery-card"><Clock3 size={17} /> Arrives in <strong>10–15 min</strong></div>
          <div className="hero-emoji">{banners[banner].emoji}</div>
          <div className="hero-circle circle-one" />
          <div className="hero-circle circle-two" />
        </div>
      </section>

      <section className="container section">
        <SectionHeading title="Shop by category" to="/products" />
        <div className="category-grid">
          {categories.map((category) => (
            <Link key={category.id} to={`/products?category=${category.id}`} className="category-card">
              <span>{category.emoji}</span>
              <strong>{category.name}</strong>
            </Link>
          ))}
        </div>
      </section>

      <section className="container section">
        <SectionHeading title="Popular near you" to="/products" />
        <ProductGrid products={products.filter((p) => p.popular)} cart={cart} addToCart={addToCart} removeFromCart={removeFromCart} favorites={favorites} toggleFavorite={toggleFavorite} />
      </section>

      <section className="container promo-strip">
        <div><span className="eyebrow">QUICKCART PLUS</span><h2>Unlimited free deliveries</h2><p>Get ₹0 delivery fees on eligible orders and exclusive deals.</p></div>
        <Link to="/profile" className="secondary-button">Explore membership</Link>
      </section>
    </>
  );
}

function ProductsPage({ cart, addToCart, removeFromCart, favorites, toggleFavorite }) {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const category = params.get("category");
  const query = params.get("q") || "";
  const [sort, setSort] = useState("popular");

  const filtered = useMemo(() => {
    let result = products.filter((product) =>
      (!category || product.category === category) &&
      (!query || product.name.toLowerCase().includes(query.toLowerCase()))
    );
    if (sort === "price-low") result = [...result].sort((a, b) => a.price - b.price);
    if (sort === "price-high") result = [...result].sort((a, b) => b.price - a.price);
    return result;
  }, [category, query, sort]);

  const categoryName = categories.find((item) => item.id === category)?.name;

  return (
    <section className="container section products-page">
      <div className="page-heading">
        <div><span className="eyebrow">GROCERY & MORE</span><h1>{categoryName || (query ? `Search results for "${query}"` : "All products")}</h1><p>{filtered.length} products available for fast delivery</p></div>
        <select value={sort} onChange={(e) => setSort(e.target.value)}><option value="popular">Popular</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option></select>
      </div>
      {filtered.length ? <ProductGrid products={filtered} cart={cart} addToCart={addToCart} removeFromCart={removeFromCart} favorites={favorites} toggleFavorite={toggleFavorite} /> : <EmptyState title="No products found" text="Try a different search or category." />}
    </section>
  );
}

function ProductGrid({ products: list, cart, addToCart, removeFromCart, favorites, toggleFavorite }) {
  return <div className="product-grid">{list.map((product) => <ProductCard key={product.id} product={product} quantity={cart[product.id] || 0} addToCart={addToCart} removeFromCart={removeFromCart} favorite={favorites.includes(product.id)} toggleFavorite={toggleFavorite} />)}</div>;
}

function ProductCard({ product, quantity, addToCart, removeFromCart, favorite, toggleFavorite }) {
  return (
    <article className="product-card">
      <Link to={`/product/${product.id}`} className="product-image"><span>{product.emoji}</span><em>{Math.round((1 - product.price / product.mrp) * 100)}% OFF</em></Link>
      <button className={`favorite ${favorite ? "selected" : ""}`} onClick={() => toggleFavorite(product.id)} aria-label="Favorite"><Heart size={17} fill={favorite ? "currentColor" : "none"} /></button>
      <div className="product-info">
        <Link to={`/product/${product.id}`}><h3>{product.name}</h3></Link>
        <p className="unit">{product.unit}</p>
        <div className="rating"><Star size={13} fill="currentColor" /> {product.rating}</div>
        <div className="price-row"><div><strong>{money(product.price)}</strong> <del>{money(product.mrp)}</del></div>{quantity === 0 ? <button className="add-button" onClick={() => addToCart(product.id)}>ADD</button> : <QuantityControl quantity={quantity} onAdd={() => addToCart(product.id)} onRemove={() => removeFromCart(product.id)} />}</div>
      </div>
    </article>
  );
}

function QuantityControl({ quantity, onAdd, onRemove }) {
  return <div className="quantity"><button onClick={onRemove}><Minus size={14} /></button><b>{quantity}</b><button onClick={onAdd}><Plus size={14} /></button></div>;
}

function ProductPage({ cart, addToCart, removeFromCart, favorites, toggleFavorite }) {
  const { id } = useParams();
  const product = products.find((item) => item.id === Number(id));
  if (!product) return <NotFound />;
  const quantity = cart[product.id] || 0;

  return (
    <section className="container section product-details">
      <Link to="/products" className="back-link"><ArrowLeft size={17} /> Back to products</Link>
      <div className="detail-layout">
        <div className="detail-image"><span>{product.emoji}</span><div className="delivery-pill"><Clock3 size={15} /> Delivery in 10–15 min</div></div>
        <div className="detail-copy">
          <div className="detail-rating"><Star size={15} fill="currentColor" /> {product.rating} · 250+ ratings</div>
          <h1>{product.name}</h1><p className="detail-unit">{product.unit}</p>
          <p className="detail-description">Fresh, carefully selected and packed for quick delivery. Quality checked before dispatch from your nearest store.</p>
          <div className="detail-price"><strong>{money(product.price)}</strong><del>{money(product.mrp)}</del><span>Save {money(product.mrp - product.price)}</span></div>
          <div className="detail-actions">
            {quantity === 0 ? <button className="primary-button" onClick={() => addToCart(product.id)}>Add to cart <ShoppingCart size={18} /></button> : <QuantityControl quantity={quantity} onAdd={() => addToCart(product.id)} onRemove={() => removeFromCart(product.id)} />}
            <button className="secondary-button" onClick={() => toggleFavorite(product.id)}><Heart size={18} fill={favorites.includes(product.id) ? "currentColor" : "none"} /> {favorites.includes(product.id) ? "Saved" : "Save"}</button>
          </div>
          <div className="feature-list"><div><Clock3 /> <span><strong>Fast delivery</strong><small>Usually reaches you within 10–15 minutes</small></span></div><div><CheckCircle2 /> <span><strong>Quality assured</strong><small>Freshness checked before packing</small></span></div></div>
        </div>
      </div>
    </section>
  );
}

function CartPage({ cart, addToCart, removeFromCart, clearCart }) {
  const items = Object.entries(cart).map(([id, quantity]) => ({ ...products.find((p) => p.id === Number(id)), quantity })).filter(Boolean);
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const delivery = subtotal >= 299 ? 0 : 25;
  const total = subtotal + delivery;

  if (!items.length) return <section className="container section"><EmptyState title="Your cart is empty" text="Add some groceries and they will appear here." action="Start shopping" /></section>;

  return (
    <section className="container section cart-page">
      <div className="page-heading"><div><span className="eyebrow">YOUR BAG</span><h1>Shopping cart</h1><p>{items.reduce((s, i) => s + i.quantity, 0)} items</p></div><button className="text-button" onClick={clearCart}><Trash2 size={16} /> Clear cart</button></div>
      <div className="cart-layout">
        <div className="cart-items">{items.map((item) => <div className="cart-item" key={item.id}><div className="cart-thumb">{item.emoji}</div><div className="cart-item-main"><h3>{item.name}</h3><p>{item.unit}</p><strong>{money(item.price)}</strong></div><QuantityControl quantity={item.quantity} onAdd={() => addToCart(item.id)} onRemove={() => removeFromCart(item.id)} /></div>)}</div>
        <aside className="summary"><h2>Bill details</h2><div><span>Item total</span><b>{money(subtotal)}</b></div><div><span>Delivery fee</span><b>{delivery ? money(delivery) : "FREE"}</b></div><div><span>Handling fee</span><b>{money(5)}</b></div><hr /><div className="grand"><span>Total</span><b>{money(total + 5)}</b></div><Link to="/checkout" className="primary-button full">Proceed to checkout <ChevronRight size={18} /></Link><small>Free delivery on orders above ₹299</small></aside>
      </div>
    </section>
  );
}

function CheckoutPage({ cart, clearCart, address, setAddress }) {
  const navigate = useNavigate();
  const [payment, setPayment] = useState("cod");
  const [placed, setPlaced] = useState(false);
  const items = Object.entries(cart).map(([id, quantity]) => ({ ...products.find((p) => p.id === Number(id)), quantity })).filter(Boolean);
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const total = subtotal + (subtotal >= 299 ? 0 : 25) + 5;

  if (!items.length && !placed) return <section className="container section"><EmptyState title="Nothing to checkout" text="Your cart is empty." action="Go shopping" /></section>;

  const placeOrder = () => {
    const order = { id: `QC${Date.now().toString().slice(-7)}`, date: new Date().toLocaleString("en-IN"), total, items, status: "Confirmed" };
    localStorage.setItem("qc-last-order", JSON.stringify(order));
    clearCart();
    setPlaced(true);
  };

  if (placed) return <section className="container section success-page"><div className="success-icon"><CheckCircle2 size={48} /></div><span className="eyebrow">ORDER CONFIRMED</span><h1>Your groceries are on the way!</h1><p>Order placed successfully. Your delivery should arrive in about 10–15 minutes.</p><div className="success-actions"><Link to="/orders" className="primary-button">Track order</Link><Link to="/" className="secondary-button">Continue shopping</Link></div></section>;

  return (
    <section className="container section checkout">
      <div className="page-heading"><div><span className="eyebrow">CHECKOUT</span><h1>Almost there</h1></div></div>
      <div className="checkout-layout">
        <div>
          <div className="checkout-card"><h2>Delivery address</h2><div className="address-option selected"><MapPin /><div><strong>{address}</strong><small>Home · Deliver here</small></div><CheckCircle2 /></div><button className="text-button" onClick={() => navigate("/profile")}>Change address</button></div>
          <div className="checkout-card"><h2>Payment method</h2>{[["cod", "Cash on delivery", "Pay when your order arrives"], ["upi", "UPI", "Google Pay, PhonePe, Paytm and more"], ["card", "Credit / Debit card", "Visa, Mastercard and RuPay"]].map(([value, title, desc]) => <label className={`payment-option ${payment === value ? "selected" : ""}`} key={value}><input type="radio" name="payment" value={value} checked={payment === value} onChange={(e) => setPayment(e.target.value)} /><span><strong>{title}</strong><small>{desc}</small></span></label>)}</div>
        </div>
        <aside className="summary"><h2>Order summary</h2>{items.map((item) => <div className="summary-item" key={item.id}><span>{item.name} × {item.quantity}</span><b>{money(item.price * item.quantity)}</b></div>)}<hr /><div><span>Subtotal</span><b>{money(subtotal)}</b></div><div><span>Delivery</span><b>{subtotal >= 299 ? "FREE" : money(25)}</b></div><div><span>Handling</span><b>{money(5)}</b></div><div className="grand"><span>Payable</span><b>{money(total)}</b></div><button className="primary-button full" onClick={placeOrder}>Place order · {money(total)}</button></aside>
      </div>
    </section>
  );
}

function OrdersPage() {
  const order = JSON.parse(localStorage.getItem("qc-last-order") || "null");
  return <section className="container section"><div className="page-heading"><div><span className="eyebrow">ORDERS</span><h1>Your orders</h1></div></div>{order ? <div className="order-card"><div className="order-top"><div><strong>#{order.id}</strong><small>{order.date}</small></div><span className="status"><span />{order.status}</span></div><div className="progress"><span className="done">Confirmed</span><span className="active">Packing</span><span>Out for delivery</span><span>Delivered</span></div><div className="order-bottom"><span>{order.items.reduce((s, i) => s + i.quantity, 0)} items · {money(order.total)}</span><button className="secondary-button">View details</button></div></div> : <EmptyState title="No orders yet" text="Your completed orders will show up here." action="Shop groceries" />}</section>;
}

function ProfilePage({ address, setAddress }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(address);
  const save = () => { setAddress(draft || "Rasapudipalem, Visakhapatnam"); setEditing(false); };
  return <section className="container section profile"><div className="profile-head"><div className="avatar">A</div><div><span className="eyebrow">ACCOUNT</span><h1>Welcome back</h1><p>Manage your account and delivery preferences.</p></div></div><div className="profile-grid"><div className="profile-card"><h2>Delivery address</h2>{editing ? <><textarea value={draft} onChange={(e) => setDraft(e.target.value)} /><button className="primary-button" onClick={save}>Save address</button></> : <><div className="saved-address"><MapPin /><div><strong>Home</strong><span>{address}</span></div></div><button className="text-button" onClick={() => setEditing(true)}>Edit address</button></>}</div><div className="profile-card"><h2>Quick links</h2><Link to="/orders" className="profile-link"><Clock3 /> My orders <ChevronRight /></Link><Link to="/cart" className="profile-link"><ShoppingCart /> My cart <ChevronRight /></Link><Link to="/products" className="profile-link"><Menu /> Browse products <ChevronRight /></Link></div></div></section>;
}

function SectionHeading({ title, to }) {
  return <div className="section-heading"><h2>{title}</h2><Link to={to}>View all <ChevronRight size={16} /></Link></div>;
}

function EmptyState({ title, text, action }) {
  return <div className="empty-state"><div className="empty-icon"><ShoppingCart size={34} /></div><h2>{title}</h2><p>{text}</p>{action && <Link to="/products" className="primary-button">{action}</Link>}</div>;
}

function NotFound() {
  return <section className="container section empty-state"><h1>Page not found</h1><p>The page you're looking for doesn't exist.</p><Link to="/" className="primary-button">Back home</Link></section>;
}

function MobileNav({ cartCount }) {
  return <nav className="mobile-nav"><Link to="/"><Home size={19} />Home</Link><Link to="/products"><Search size={19} />Browse</Link><Link to="/cart" className="mobile-cart"><ShoppingCart size={20} />{cartCount > 0 && <b>{cartCount}</b>}Cart</Link><Link to="/orders"><Clock3 size={19} />Orders</Link><Link to="/profile"><UserRound size={19} />Account</Link></nav>;
}

export default App;