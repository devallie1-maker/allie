import { Printer, Download, CheckCircle2 } from 'lucide-react';

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildReceiptHtml(order) {
  const items = order?.items || [];
  const addr = order?.shippingAddress || {};
  const isPaid = order?.paymentStatus === 'paid';
  const isRefunded = order?.paymentStatus === 'refunded';
  const badgeText = isRefunded ? 'REFUNDED' : isPaid ? 'PAID · VERIFIED' : 'PENDING';
  const badgeColor = isRefunded ? '#c62828' : isPaid ? '#0d9668' : '#b26a00';
  const dateStr = new Date(order?.createdAt || Date.now()).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const rowsHtml = items
    .map(
      (item) => `
      <tr>
        <td style="padding:10px 8px;border-bottom:1px solid #ece6eb;">
          <strong>${escapeHtml(item.name)}</strong><br/>
          <span style="font-size:11px;color:#6f5f68;">Option: ${escapeHtml(item.size || 'Standard')}</span>
        </td>
        <td style="padding:10px 8px;border-bottom:1px solid #ece6eb;text-align:center;">${Number(item.quantity || 1)}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #ece6eb;text-align:right;">Rs. ${Number(item.price || 0).toLocaleString('en-IN')}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #ece6eb;text-align:right;font-weight:700;">Rs. ${(Number(item.price || 0) * Number(item.quantity || 1)).toLocaleString('en-IN')}</td>
      </tr>`
    )
    .join('');

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8"/>
  <title>ALLIE Receipt — ${escapeHtml(order?.orderNumber)}</title>
  <style>
    body { font-family: 'Inter', Arial, sans-serif; color:#1f1720; margin:0; padding:24px; background:#f8f5f7; }
    .sheet { max-width:720px; margin:0 auto; background:#fff; border:1px solid #e6dde3; border-radius:16px; padding:32px; }
    @media print { body { background:#fff; padding:0; } .sheet { border:none; padding:16px; } .no-print { display:none; } }
  </style>
</head>
<body>
  <div class="sheet">
    <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #231622;padding-bottom:18px;margin-bottom:20px;gap:12px;flex-wrap:wrap;">
      <div>
        <div style="font-size:24px;font-weight:800;letter-spacing:0.06em;color:#361228;">ALLIE.</div>
        <div style="font-size:12px;color:#6f5f68;margin-top:4px;">Official Order &amp; Payment Receipt</div>
        <div style="font-size:11px;color:#6f5f68;">support.allie@gmail.com</div>
      </div>
      <div style="text-align:right;">
        <div style="display:inline-block;padding:4px 12px;border-radius:999px;font-size:11px;font-weight:800;border:1px solid ${badgeColor};color:${badgeColor};">${badgeText}</div>
        <div style="font-size:13px;font-weight:700;margin-top:8px;">Receipt #${escapeHtml(order?.orderNumber)}</div>
        <div style="font-size:11px;color:#6f5f68;">${escapeHtml(dateStr)}</div>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:22px;font-size:12px;">
      <div style="background:#faf7f9;padding:14px;border-radius:10px;border:1px solid #efe7ec;">
        <div style="font-size:10px;font-weight:700;color:#8c7a86;text-transform:uppercase;margin-bottom:6px;">Billed &amp; Shipped To</div>
        <strong>${escapeHtml(order?.customerName)}</strong><br/>
        ${escapeHtml(order?.customerEmail)}<br/>
        ${order?.customerPhone ? `${escapeHtml(order.customerPhone)}<br/>` : ''}
        ${escapeHtml(addr.line1 || '')}<br/>
        ${escapeHtml([addr.city, addr.state, addr.postalCode].filter(Boolean).join(', '))} ${escapeHtml(addr.country || '')}
      </div>
      <div style="background:#faf7f9;padding:14px;border-radius:10px;border:1px solid #efe7ec;">
        <div style="font-size:10px;font-weight:700;color:#8c7a86;text-transform:uppercase;margin-bottom:6px;">Payment Verification</div>
        <div><strong>Method:</strong> ${order?.paymentMethod === 'famgateway' ? 'Instant UPI' : escapeHtml(order?.paymentMethod?.toUpperCase())}</div>
        <div><strong>Transaction / UTR ID:</strong> <code>${escapeHtml(order?.paymentId || 'Pending')}</code></div>
        <div><strong>Gateway Ref:</strong> <code>${escapeHtml(order?.gatewayOrderId || order?.orderNumber)}</code></div>
        <div><strong>Order Status:</strong> ${escapeHtml((order?.orderStatus || 'processing').toUpperCase())}</div>
      </div>
    </div>

    <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:18px;">
      <thead>
        <tr style="background:#f4eef2;color:#361228;text-align:left;font-size:11px;text-transform:uppercase;">
          <th style="padding:10px 8px;">Item</th>
          <th style="padding:10px 8px;text-align:center;">Qty</th>
          <th style="padding:10px 8px;text-align:right;">Price</th>
          <th style="padding:10px 8px;text-align:right;">Amount</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>

    <div style="margin-left:auto;max-width:260px;font-size:13px;display:grid;gap:6px;">
      <div style="display:flex;justify-content:space-between;color:#6f5f68;"><span>Subtotal</span><span>Rs. ${Number(order?.subtotal ?? order?.total ?? 0).toLocaleString('en-IN')}</span></div>
      <div style="display:flex;justify-content:space-between;color:#6f5f68;"><span>Shipping</span><span>FREE</span></div>
      <div style="display:flex;justify-content:space-between;font-size:16px;font-weight:800;color:#361228;border-top:2px solid #231622;padding-top:8px;margin-top:4px;">
        <span>Total Paid</span><span>Rs. ${Number(order?.total || 0).toLocaleString('en-IN')}</span>
      </div>
    </div>

    <div style="margin-top:26px;padding-top:14px;border-top:1px solid #ece6eb;font-size:11px;color:#6f5f68;text-align:center;">
      Thank you for shopping with ALLIE. This is a computer-generated official payment receipt.
    </div>
  </div>
</body>
</html>`;
}

export function openOfficialReceiptPrint(order) {
  const html = buildReceiptHtml(order);
  const win = window.open('', '_blank', 'width=820,height=900');
  if (!win) {
    downloadOfficialReceipt(order);
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 250);
}

export function downloadOfficialReceipt(order) {
  const html = buildReceiptHtml(order);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ALLIE-Receipt-${order?.orderNumber || 'order'}.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function OrderReceipt({ order }) {
  if (!order) return null;
  const addr = order.shippingAddress || {};
  const isPaid = order.paymentStatus === 'paid';
  const isRefunded = order.paymentStatus === 'refunded';

  return (
    <div
      style={{
        textAlign: 'left',
        background: '#ffffff',
        color: '#1f1720',
        borderRadius: 18,
        border: '1px solid rgba(54, 18, 40, 0.14)',
        padding: '20px 18px',
        boxShadow: '0 12px 30px rgba(35, 22, 34, 0.06)',
        display: 'grid',
        gap: 14,
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: 10,
          paddingBottom: 12,
          borderBottom: '1px dashed rgba(54, 18, 40, 0.18)',
        }}
      >
        <div>
          <div style={{ fontWeight: 800, fontSize: 16, letterSpacing: '0.05em', color: '#361228' }}>
            ALLIE. OFFICIAL RECEIPT
          </div>
          <div style={{ fontSize: 11, color: '#6f5f68', marginTop: 2 }}>
            Receipt #{order.orderNumber} · {new Date(order.createdAt || Date.now()).toLocaleString('en-IN')}
          </div>
        </div>
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            fontSize: 10,
            fontWeight: 800,
            padding: '4px 10px',
            borderRadius: 999,
            background: isRefunded
              ? 'rgba(198, 40, 40, 0.1)'
              : isPaid
                ? 'rgba(13, 150, 104, 0.12)'
                : 'rgba(201, 151, 0, 0.14)',
            color: isRefunded ? '#c62828' : isPaid ? '#0d9668' : '#8a6200',
          }}
        >
          <CheckCircle2 size={12} />
          {isRefunded ? 'REFUNDED' : isPaid ? 'PAID · VERIFIED' : 'PENDING'}
        </span>
      </div>

      <div style={{ display: 'grid', gap: 6, fontSize: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ color: '#6f5f68' }}>Transaction / UTR ID</span>
          <code>{order.paymentId || 'Pending'}</code>
        </div>
        {order.gatewayOrderId && (
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ color: '#6f5f68' }}>Gateway Ref</span>
            <code>{order.gatewayOrderId}</code>
          </div>
        )}
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ color: '#6f5f68' }}>Customer</span>
          <strong>{order.customerName}</strong>
        </div>
        {addr.line1 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ color: '#6f5f68' }}>Ship To</span>
            <span style={{ textAlign: 'right' }}>
              {addr.line1}, {addr.city} {addr.postalCode}
            </span>
          </div>
        )}
      </div>

      <div
        style={{
          borderTop: '1px solid rgba(54, 18, 40, 0.1)',
          borderBottom: '1px solid rgba(54, 18, 40, 0.1)',
          padding: '10px 0',
          display: 'grid',
          gap: 8,
          fontSize: 12,
        }}
      >
        {(order.items || []).map((item, idx) => (
          <div
            key={`${item.productId}-${idx}`}
            style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}
          >
            <span>
              <strong>{item.name}</strong> ({item.size || 'Std'}) × {item.quantity}
            </span>
            <strong>Rs. {(Number(item.price) * Number(item.quantity)).toLocaleString('en-IN')}</strong>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 15, fontWeight: 800, color: '#361228' }}>
        <span>Total Paid (incl. Free Shipping)</span>
        <span>Rs. {Number(order.total || 0).toLocaleString('en-IN')}</span>
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button
          type="button"
          className="btn btn-primary"
          style={{ minHeight: 40, padding: '0 14px', fontSize: 12, flex: 1 }}
          onClick={() => openOfficialReceiptPrint(order)}
        >
          <Printer size={14} /> Print / Save PDF Receipt
        </button>
        <button
          type="button"
          className="btn"
          style={{ minHeight: 40, padding: '0 14px', fontSize: 12 }}
          onClick={() => downloadOfficialReceipt(order)}
        >
          <Download size={14} /> Download
        </button>
      </div>
    </div>
  );
}
