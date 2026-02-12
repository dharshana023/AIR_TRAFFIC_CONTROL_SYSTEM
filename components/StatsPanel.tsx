
import React from 'react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  AreaChart, Area, Cell, PieChart, Pie 
} from 'recharts';
import { Flight } from '../types';

interface Props {
  flights: Flight[];
}

const StatsPanel: React.FC<Props> = ({ flights }) => {
  const statusData = [
    { name: 'En-route', value: flights.filter(f => f.status === 'en-route').length },
    { name: 'Ascending', value: flights.filter(f => f.status === 'ascending').length },
    { name: 'Descending', value: flights.filter(f => f.status === 'descending').length },
    { name: 'Delayed', value: flights.filter(f => f.status === 'delayed').length },
  ];

  const altitudeBins = [
    { name: '10-15k', count: flights.filter(f => f.altitude >= 10000 && f.altitude < 15000).length },
    { name: '15-20k', count: flights.filter(f => f.altitude >= 15000 && f.altitude < 20000).length },
    { name: '20-25k', count: flights.filter(f => f.altitude >= 20000 && f.altitude < 25000).length },
    { name: '25-30k', count: flights.filter(f => f.altitude >= 25000 && f.altitude < 30000).length },
    { name: '30k+', count: flights.filter(f => f.altitude >= 30000).length },
  ];

  const COLORS = ['#ef4444', '#b91c1c', '#7f1d1d', '#facc15'];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <div className="bg-zinc-900/50 p-6 rounded-lg border border-red-900/30">
        <h3 className="text-sm font-mono text-zinc-400 mb-4 uppercase tracking-widest">Altitude Distribution (FT)</h3>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={altitudeBins}>
              <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
              <XAxis dataKey="name" stroke="#71717a" fontSize={10} tickLine={false} axisLine={false} />
              <YAxis stroke="#71717a" fontSize={10} tickLine={false} axisLine={false} />
              <Tooltip 
                contentStyle={{ backgroundColor: '#18181b', border: '1px solid #7f1d1d', borderRadius: '4px' }}
                itemStyle={{ color: '#ef4444' }}
              />
              <Bar dataKey="count" fill="#ef4444" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="bg-zinc-900/50 p-6 rounded-lg border border-red-900/30">
        <h3 className="text-sm font-mono text-zinc-400 mb-4 uppercase tracking-widest">Operational Status</h3>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={statusData}
                innerRadius={60}
                outerRadius={80}
                paddingAngle={5}
                dataKey="value"
              >
                {statusData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} stroke="none" />
                ))}
              </Pie>
              <Tooltip 
                 contentStyle={{ backgroundColor: '#18181b', border: '1px solid #7f1d1d', borderRadius: '4px' }}
              />
            </PieChart>
          </ResponsiveContainer>
          <div className="flex flex-wrap justify-center gap-4 mt-2">
            {statusData.map((d, i) => (
                <div key={d.name} className="flex items-center gap-2 text-[10px] font-mono uppercase">
                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS[i] }}></div>
                    <span>{d.name}</span>
                </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default StatsPanel;
