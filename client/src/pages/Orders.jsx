import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Printer, Truck, CheckCircle2, Clock } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import SEO from '../components/SEO';
import { openOfficialReceiptPrint } from '../components/OrderReceipt';

const ORDER_STEPS = ['pending', 'processing', 'shipped', 'delivered'];

export default function Orders() {
  const { user, setAuthModalOpen } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    apiFetch('/orders/my')
      .then(setOrders)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [user]);

  const paidOrders = orders.filter((o) => o.paymentStatus === 'paid');
  const inTransitCount = orders.filter((o) =>
    ['processing', 'shipped'].includes(o.orderStatus)
  ).length;
  const totalSpent = paidOrders.reduce((s, o) => s + Number(o.total || 0), 0);

  const visibleOrders = orders.filter((o) => {
    if (filter === 'all') return true;
    if (filter === 'unpaid') return o.paymentStatus !== 'paid' && o.paymentStatus !== 'refunded';
    if (filter === 'refunded') return o.paymentStatus === 'refunded';
    return o.orderStatus === filter;
  });

  return (
    <div className="page-wrap">
      <SEO title="My Orders | ALLIE Footwear" canonicalPath="/orders" />
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          flexWrap: 'wrap',
          gap: 16,
          marginBottom: 24,
        }}
      >
        <div>
          <div className="section-label">IDENTITY / ORDER ARCHIVE</div>
          <h1 style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: 38 }}>
            Your Allocations
          </h1>
        </div>
        {user && (
          <Link to="/profile" className="btn">
            Manage Profile & Address →
          </Link>
        )}
      </div>

      {!user ? (
        <div className="glass-panel">
          <p style={{ color: 'var(--muted)', marginBottom: 16 }}>
            Sign in to view your ALLIE order transmissions and live tracking status.
          </p>
          <button className="btn btn-primary" onClick={() => setAuthModalOpen(true)}>
            Sign In →
          </button>
        </div>
      ) : loading ? (
        <div className="glass-panel">Loading orders...</div>
      ) : (
        <>
          {/* SUMMARY STATS */}
          <div className="stat-grid">
            <div className="stat-card">
              <small>Total Orders</small>
              <strong>{orders.length}</strong>
            </div>
            <div className="stat-card">
              <small>Confirmed (Paid)</small>
              <strong>{paidOrders.length}</strong>
            </div>
            <div className="stat-card">
              <small>In Fulfillment</small>
              <strong style={{ color: 'var(--gold)' }}>{inTransitCount}</strong>
            </div>
            <div className="stat-card">
              <small>Total Spent</small>
              <strong>Rs. {totalSpent.toLocaleString('en-IN')}</strong>
            </div>
          </div>

          {/* FILTER BAR */}
          {orders.length > 0 && (
            <div className="filters" style={{ marginBottom: 20 }}>
              {[
                ['all', 'All Orders'],
                ['processing', 'Processing'],
                ['shipped', 'Shipped'],
                ['delivered', 'Delivered'],
                ['unpaid', 'Awaiting Payment'],
                ['refunded', 'Refunded'],
                ['cancelled', 'Cancelled'],
              ].map(([key, label]) => (
                <button
                  key={key}
                  className={`filter ${filter === key ? 'active' : ''}`}
                  onClick={() => setFilter(key)}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {visibleOrders.length === 0 ? (
            <div className="glass-panel" style={{ color: 'var(--muted)' }}>
              {orders.length === 0
                ? `No orders recorded under ${user.email}.`
                : 'No orders match the selected filter.'}
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 18 }}>
              {visibleOrders.map((o) => {
                const stepIdx = ORDER_STEPS.indexOf(o.orderStatus);
                const isPaid = o.paymentStatus === 'paid';
                return (
                  <div className="glass-panel" key={o._id}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: 12,
                        paddingBottom: 14,
                        borderBottom: '1px solid rgba(255,255,255,0.08)',
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                          <strong style={{ fontSize: 18 }}>{o.orderNumber}</strong>
                          <span
                            className={`size-chip ${isPaid ? 'active' : ''}`}
                            style={{ fontSize: 10, padding: '4px 10px' }}
                          >
                            {isPaid ? (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                <CheckCircle2 size={11} /> PAID · CONFIRMED
                              </span>
                            ) : (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--gold)' }}>
                                <Clock size={11} /> {o.paymentStatus?.toUpperCase()}
                              </span>
                            )}
                          </span>
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>
                          {new Date(o.createdAt).toLocaleString()} · Method:{' '}
                          {o.paymentMethod === 'famgateway' ? 'UPI' : o.paymentMethod?.toUpperCase()}
                          {o.paymentId ? ` · Txn ID: ${o.paymentId}` : ''}
                        </div>
                      </div>

                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--green)' }}>
                          Rs. {Number(o.total).toLocaleString('en-IN')}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--gold)', textTransform: 'uppercase' }}>
                          Status: {o.orderStatus}
                        </div>
                      </div>
                    </div>

                    {o.items?.length > 0 && (
                      <div
                        style={{
                          display: 'grid',
                          gap: 10,
                          marginTop: 14,
                          paddingBottom: 14,
                          borderBottom: '1px solid rgba(255,255,255,0.08)',
                        }}
                      >
                        {o.items.map((item, idx) => (
                          <div
                            key={`${item.productId}-${idx}`}
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: 12,
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                              {item.image && (
                                <img
                                  src={item.image}
                                  alt={item.name}
                                  style={{
                                    width: 48,
                                    height: 48,
                                    borderRadius: 10,
                                    objectFit: 'cover',
                                  }}
                                />
                              )}
                              <div>
                                <div style={{ fontWeight: 600, fontSize: 14 }}>{item.name}</div>
                                <div style={{ fontSize: 11, color: 'var(--muted)' }}>
                                  Option: {item.size} · Qty: {item.quantity} · Rs. 
                                  {Number(item.price).toLocaleString('en-IN')} each
                                </div>
                              </div>
                            </div>
                            <div style={{ fontSize: 14, fontWeight: 700 }}>
                              Rs. {(Number(item.price) * Number(item.quantity)).toLocaleString('en-IN')}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 12,
                        marginTop: 14,
                      }}
                    >
                      <div style={{ fontSize: 12, color: 'var(--muted)', lineHeight: 1.6 }}>
                        {o.shippingAddress?.line1 && (
                          <div>
                            <strong>Ship to:</strong> {o.shippingAddress.line1},{' '}
                            {o.shippingAddress.city}, {o.shippingAddress.state}{' '}
                            {o.shippingAddress.postalCode}, {o.shippingAddress.country}
                          </div>
                        )}
                        {o.trackingCode && (
                          <div style={{ color: 'var(--green)', display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 4 }}>
                            <Truck size={14} /> Tracking ID: <strong>{o.trackingCode}</strong>
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        className="size-chip"
                        onClick={() => openOfficialReceiptPrint(o)}
                        title="Print or Save Official Receipt"
                      >
                        <Printer size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                        Official Receipt
                      </button>
                    </div>

                    {o.orderStatus !== 'cancelled' && (
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(4, 1fr)',
                          gap: 8,
                          marginTop: 16,
                        }}
                      >
                        {ORDER_STEPS.map((st, idx) => (
                          <div key={st} style={{ textAlign: 'center' }}>
                            <div
                              style={{
                                height: 4,
                                borderRadius: 4,
                                background:
                                  idx <= stepIdx ? 'var(--green)' : 'rgba(255,255,255,0.12)',
                                marginBottom: 4,
                              }}
                            />
                            <span
                              style={{
                                fontSize: 10,
                                textTransform: 'uppercase',
                                color: idx <= stepIdx ? 'var(--green)' : 'var(--muted)',
                              }}
                            >
                              {st}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
