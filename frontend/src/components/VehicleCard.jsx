import { useNavigate } from 'react-router-dom';
import CarImage from './CarImage.jsx';
import { HeartIcon, ArrowIcon } from './Icons.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { inr, vehicleMeta, statusLabel } from '../services/format';

export default function VehicleCard({ vehicle: v }) {
  const navigate = useNavigate();
  const { user, toggleWatch } = useAuth();
  const watching = Boolean(user?.watchlist?.includes(v._id));
  const open = () => navigate(`/vehicles/${v._id}`);

  const onHeart = async (e) => {
    e.stopPropagation();
    if (!user) return navigate('/login', { state: { from: { pathname: '/' } } });
    if (user.role !== 'user') return;
    try {
      await toggleWatch(v._id);
    } catch (err) {
      /* non-critical */
    }
  };

  const isLive = v.status === 'live';
  return (
    <article className="v-card" onClick={open} role="link" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && open()}>
      <div className="v-card-media">
        <CarImage src={v.images?.[0]} alt={v.title} className="v-card-img" />
        <span className={`v-badge ${isLive ? '' : 'v-badge-off'}`}>● {statusLabel[v.status] || v.status}</span>
        <button
          type="button"
          className={`v-heart ${watching ? 'on' : ''}`}
          onClick={onHeart}
          aria-label={watching ? 'Remove from watchlist' : 'Add to watchlist'}
          aria-pressed={watching}
        >
          <HeartIcon size={16} fill={watching ? 'currentColor' : 'none'} />
        </button>
      </div>
      <div className="v-card-body">
        <h3 className="v-title">{v.title}</h3>
        <div className="v-meta">{vehicleMeta(v)}</div>
        <div className="v-reg">{v.regNumberMasked}</div>
        <div className="v-bid">
          Initial Bid: <strong>{inr(v.initialBid)}</strong>
        </div>
        <span className="v-link">View Details <ArrowIcon size={13} /></span>
      </div>
    </article>
  );
}
