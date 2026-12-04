// Supplier share: lets ONE partner shop READ product details from this shop.
// It only reads. It saves nothing, so no order, alert, email or red dot is ever created here.
// It stays switched off until a secret called SUPPLY_KEY (20 characters or more) is added in Cloudflare.
// Never shared: orders, customers, staff, suppliers, invoices.
module.exports = (app, { db, oneStore, h, same, batchesOf, nextExpiry, sellable }) => {
  app.get("/api/supply/products", h(async (req, res) => {
    const key = String(process.env.SUPPLY_KEY || "");
    if (key.length < 20 || !same(req.get("x-supply-key"), key)) return res.status(404).json({ error: "Not found" });
    const { slug } = await oneStore();
    const snap = await db.collection("stores").doc(slug).collection("products").get();
    res.set("Cache-Control", "no-store");
    res.json({
      products: snap.docs.map(d => {
        const x = d.data(), batches = batchesOf(x);
        return {
          id: d.id, sku: x.sku || "", name: x.name || "", description: x.description || "",
          brand: x.brand || "", flavour: x.o1 || "", weight: x.o2 || "", kind: x.kind || "general",
          tags: x.tags || [], mergeUnder: x.mergeUnder || "", live: !!x.active,
          buyPrice: x.cost == null ? null : x.cost, sellPrice: x.price || 0, mrp: x.mrp || 0,
          qty: x.qty == null ? null : sellable(x), // unexpired stock only
          expiry: nextExpiry(batches, x.expiry),
          batches: batches.map(b => ({ qty: b.qty, expiry: b.expiry || "" })),
          photos: (x.photos || []).map(i => `/api/photo/${slug}/${i}`),
        };
      }),
    });
  }));
};
