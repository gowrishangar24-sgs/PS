const { escapeHtml: h, inr, istTime } = require('../utils/format');

const row = (k, v) =>
  `<tr><td style="padding:8px 12px;color:#5a6b82;font-size:13px;border-bottom:1px solid #eef4fb;width:40%">${h(k)}</td><td style="padding:8px 12px;color:#102033;font-size:14px;font-weight:600;border-bottom:1px solid #eef4fb">${h(v)}</td></tr>`;

const badge = (text, color = '#0066ff') =>
  `<span style="display:inline-block;background:${color};color:#fff;font-size:12px;font-weight:700;padding:5px 12px;border-radius:20px;letter-spacing:.3px">${h(text)}</span>`;

function layout(title, badgeHtml, body) {
  return `<!doctype html><html><body style="margin:0;background:#f6f9fd;font-family:Segoe UI,Arial,sans-serif">
  <div style="max-width:620px;margin:24px auto;background:#fff;border:1px solid #dce6f2;border-radius:12px;overflow:hidden">
    <div style="background:linear-gradient(135deg,#07172b,#0a3b82);padding:22px 26px">
      <div style="color:#fff;font-size:22px;font-weight:700">Planet Salvages</div>
      <div style="color:#9db8e0;font-size:12px">Makes your money worth</div>
    </div>
    <div style="padding:24px 26px">
      ${badgeHtml ? `<div style="margin-bottom:12px">${badgeHtml}</div>` : ''}
      <h2 style="margin:0 0 14px;color:#0a2a5e;font-size:20px">${h(title)}</h2>
      ${body}
    </div>
    <div style="background:#eef4fb;padding:12px 26px;color:#5a6b82;font-size:12px">Automated message from Planet Salvages.</div>
  </div></body></html>`;
}

exports.otpEmail = (name, otp, purpose) => ({
  subject: 'Your Planet Salvages verification code',
  text: `Your Planet Salvages ${purpose} code is ${otp}. It expires in 10 minutes.`,
  html: layout(
    'Verify your email',
    '',
    `<p style="color:#102033;font-size:14px">Hi ${h(name || 'there')},</p>
     <p style="color:#102033;font-size:14px">Use this code to continue. It is valid for 10 minutes.</p>
     <div style="font-size:34px;letter-spacing:10px;font-weight:800;color:#0066ff;background:#eef4fb;text-align:center;padding:16px;border-radius:10px">${h(otp)}</div>
     <p style="color:#5a6b82;font-size:12px;margin-top:16px">If you didn't request this, you can ignore this email.</p>`
  ),
});

exports.loginAlertEmail = ({ user, ip, userAgent, at }) => ({
  subject: `[Planet Salvages] Customer login — ${user.name}`,
  html: layout(
    'Customer login',
    badge('USER LOGIN', '#073170'),
    `<table style="width:100%;border-collapse:collapse">${row('Name', user.name)}${row('Email', user.email)}${row('Phone', user.phone || '—')}${row('Login time', istTime(at))}${row('IP address', ip || '—')}${row('Browser / device', userAgent || '—')}</table>`
  ),
});

exports.bidAlertEmail = ({ user, vehicle, amount, previousHighest, attempt, max, at }) => {
  const final = attempt >= max;
  return {
    subject: `[Planet Salvages] Bid #${attempt}/${max} — ${vehicle.title} — ${inr(amount)}`,
    html: layout(
      'New bid received',
      final ? badge(`FINAL BID (${attempt} of ${max})`, '#d4351c') : badge(`Attempt ${attempt} of ${max}`),
      `<table style="width:100%;border-collapse:collapse">
        ${row('Customer name', user.name)}${row('Customer email', user.email)}${row('Customer phone', user.phone || '—')}
        ${row('Vehicle', vehicle.title)}${row('Reg. no.', vehicle.regNumberMasked || '—')}${row('Damage type', vehicle.damageCategory)}
        ${row('Auction ends', istTime(vehicle.auctionEndsAt))}
        ${row('Initial bid', inr(vehicle.initialBid))}${row('Previous highest bid', previousHighest ? inr(previousHighest) : 'No previous bid')}
        ${row('NEW BID AMOUNT', inr(amount))}${row('Bid time', istTime(at))}
      </table>`
    ),
  };
};

exports.combinedBidsEmail = ({ user, vehicle, allBidsForCustomerVehicle, attemptsUsed, newBidIds }) => {
  const newIds = new Set((newBidIds || []).map(String));
  const amounts = (allBidsForCustomerVehicle || []).map((bid) => bid.amount).filter((amount) => Number.isFinite(amount));
  const highest = amounts.length ? Math.max(...amounts) : 0;
  const slots = [1, 2, 3].map((attempt) => {
    const bid = (allBidsForCustomerVehicle || []).find((item) => item.attemptNumber === attempt);
    if (!bid) return { attempt, state: 'pending', amount: null, previousHighestBid: 0, createdAt: null };
    return {
      attempt,
      state: newIds.has(String(bid._id)) ? 'new' : 'earlier',
      amount: bid.amount,
      previousHighestBid: bid.previousHighestBid,
      createdAt: bid.createdAt,
    };
  });
  const submittedNewCount = slots.filter((slot) => slot.state === 'new').length;

  let subject;
  if (submittedNewCount === 3) {
    subject = `[Planet Salvages] All 3 Bids Submitted — ${vehicle.title} — Highest ${inr(highest)}`;
  } else if (submittedNewCount === 2) {
    const submitted = slots.filter((slot) => slot.state === 'new').map((slot) => slot.attempt);
    const range = submitted.join(' & ');
    subject = `[Planet Salvages] 2 Bids Submitted (Attempts ${range} of 3) — ${vehicle.title} — Highest ${inr(highest)}`;
  } else {
    const attempt = slots.find((slot) => slot.state === 'new')?.attempt || attemptsUsed;
    subject = `[Planet Salvages] Bid #${attempt}/3 Submitted — ${vehicle.title} — ${inr(highest)}${attempt === 3 ? ' — FINAL BID' : ''}`;
  }

  const phoneLine = user.phone ? row('Phone', user.phone) : '';
  const bidRows = slots.map((slot) => {
    const status = slot.state === 'new'
      ? badge('NEW', '#0066ff')
      : slot.state === 'earlier'
        ? badge('Earlier', '#5a6b82')
        : badge('Pending', '#b45309');
    return `<tr>
      <td style="padding:9px 10px;border-bottom:1px solid #dce6f2;font-weight:700">Bid ${slot.attempt}/3</td>
      <td style="padding:9px 10px;border-bottom:1px solid #dce6f2">${slot.amount ? inr(slot.amount) : 'Not submitted'}</td>
      <td style="padding:9px 10px;border-bottom:1px solid #dce6f2">${slot.previousHighestBid ? inr(slot.previousHighestBid) : '—'}</td>
      <td style="padding:9px 10px;border-bottom:1px solid #dce6f2">${status}</td>
      <td style="padding:9px 10px;border-bottom:1px solid #dce6f2">${slot.createdAt ? istTime(slot.createdAt) : '—'}</td>
    </tr>`;
  }).join('');

  const statusText = `${attemptsUsed} / 3 ${attemptsUsed === 3 ? 'Completed' : 'Used'}`;
  const textRows = slots.map((slot) => `Bid ${slot.attempt}/3: ${slot.amount ? inr(slot.amount) : 'Not submitted'} | ${slot.state === 'new' ? 'NEW' : slot.state === 'earlier' ? 'Earlier' : 'Pending'}`).join('\n');
  const text = `Planet Salvages — Customer Bid Summary\n${statusText}\n\nName: ${user.name || '—'}\nUsername: ${user.username ? '@' + user.username : '—'}\nEmail: ${user.email || '—'}${user.phone ? '\nPhone: ' + user.phone : ''}\nVehicle: ${vehicle.title}\nReg. no.: ${vehicle.regNumberMasked || '—'}\nDamage category: ${vehicle.damageCategory || '—'}\nInitial bid: ${inr(vehicle.initialBid)}\nAuction ends: ${istTime(vehicle.auctionEndsAt)}\n\n${textRows}\n\nTotal attempts used: ${attemptsUsed} / 3\nHighest amount submitted by this customer: ${inr(highest)}`;

  return {
    subject,
    text,
    html: layout(
      'Customer Bid Summary',
      badge(statusText, attemptsUsed === 3 ? '#dc2626' : '#0a3b82'),
      `<table style="width:100%;border-collapse:collapse;margin-bottom:16px">
        ${row('Name', user.name || '—')}${user.username ? row('Username', '@' + user.username) : ''}${row('Email', user.email || '—')}${phoneLine}
      </table>
      <table style="width:100%;border-collapse:collapse;margin-bottom:16px">
        ${row('Vehicle', vehicle.title)}${row('Masked Reg. No.', vehicle.regNumberMasked || '—')}${row('Damage Category', vehicle.damageCategory || '—')}
        ${row('Initial Bid', inr(vehicle.initialBid))}${row('Auction End Time', istTime(vehicle.auctionEndsAt))}
      </table>
      <div style="overflow-x:auto">
        <table style="width:100%;border-collapse:collapse;font-size:13px">
          <thead><tr style="background:#eef4fb;color:#102033">
            <th style="padding:9px 10px;text-align:left">Attempt</th><th style="padding:9px 10px;text-align:left">Bid Amount</th>
            <th style="padding:9px 10px;text-align:left">Previous Highest</th><th style="padding:9px 10px;text-align:left">Status</th>
            <th style="padding:9px 10px;text-align:left">Time (IST)</th>
          </tr></thead><tbody>${bidRows}</tbody>
        </table>
      </div>
      <p style="margin:16px 0 0;color:#102033;font-weight:700;font-size:13px">Total attempts used: ${attemptsUsed} / 3 &nbsp;•&nbsp; Highest amount submitted by this customer: ${inr(highest)}</p>`
    ),
  };
};

exports.settlementEmail = ({ vehicle, status, reason, winner, forWinner }) => {
  const sold = status === 'sold';
  const title = forWinner ? `Congratulations — you won ${vehicle.title}` : `Auction ${status}: ${vehicle.title}`;
  return {
    subject: `[Planet Salvages] ${forWinner ? 'You won' : 'Auction ' + status} — ${vehicle.title}`,
    html: layout(
      title,
      badge(sold ? 'SOLD' : status.toUpperCase(), sold ? '#1a8f4c' : '#5a6b82'),
      `<table style="width:100%;border-collapse:collapse">
        ${row('Vehicle', vehicle.title)}${row('Reg. no.', vehicle.regNumberMasked || '—')}
        ${row('Result', reason)}
        ${sold ? row('Winning bid', inr(vehicle.currentHighestBid)) : ''}
        ${sold && !forWinner && winner ? row('Winner', `${winner.name} (${winner.email}, ${winner.phone || 'no phone'})`) : ''}
        ${row('Total bids', String(vehicle.bidCount))}${row('Settled at', istTime(new Date()))}
      </table>
      ${forWinner ? '<p style="color:#102033;font-size:14px;margin-top:16px">Our team will contact you shortly with payment and documentation steps. Please pay only to the official Planet Salvages bank account.</p>' : ''}`
    ),
  };
};

exports.inquiryEmail = (inq, vehicle) => ({
  subject: `[Planet Salvages] New inquiry from ${inq.name}`,
  html: layout(
    'New website inquiry',
    badge('INQUIRY'),
    `<table style="width:100%;border-collapse:collapse">${row('Name', inq.name)}${row('Email', inq.email)}${row('Phone', inq.phone || '—')}${vehicle ? row('Vehicle', vehicle.title) : ''}${row('Message', inq.message)}${row('Received', istTime(inq.createdAt))}</table>`
  ),
});
