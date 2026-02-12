
import React, { useRef, useEffect, useState } from 'react';
import * as d3 from 'd3';
import { Flight } from '../types';
import { calculatePredictionPath } from '../services/dataService';

interface Props {
  flights: Flight[];
  selectedFlight: Flight | null;
  onFlightSelect: (flight: Flight) => void;
}

const FlightMap: React.FC<Props> = ({ flights, selectedFlight, onFlightSelect }) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const mapGroupRef = useRef<SVGGElement>(null);
  const flightGroupRef = useRef<SVGGElement>(null);
  const pathGroupRef = useRef<SVGGElement>(null);
  const [feed, setFeed] = useState<string[]>([]);

  // Initialize Map (Static Layer)
  useEffect(() => {
    if (!svgRef.current) return;

    const svg = d3.select(svgRef.current);
    const width = svgRef.current.clientWidth;
    const height = svgRef.current.clientHeight;

    const projection = d3.geoMercator()
      .scale(width / 6.5)
      .translate([width / 2, height / 1.5]);

    const path = d3.geoPath().projection(projection);

    d3.json('https://raw.githubusercontent.com/holtzy/D3-graph-gallery/master/DATA/world.geojson').then((data: any) => {
      const g = d3.select(mapGroupRef.current);
      g.selectAll("path")
        .data(data.features)
        .enter()
        .append("path")
        .attr("d", path as any)
        .attr("fill", "#09090b")
        .attr("stroke", "#450a0a")
        .attr("stroke-width", 0.5);
    });
  }, []);

  // Update Flights and Prediction Path
  useEffect(() => {
    if (!svgRef.current || !flightGroupRef.current || !pathGroupRef.current) return;

    const width = svgRef.current.clientWidth;
    const height = svgRef.current.clientHeight;
    const projection = d3.geoMercator()
      .scale(width / 6.5)
      .translate([width / 2, height / 1.5]);

    const flightG = d3.select(flightGroupRef.current);
    const pathG = d3.select(pathGroupRef.current);

    // --- Render Flights ---
    const circles = flightG.selectAll("circle.flight-node")
      .data(flights, (d: any) => d.id);

    // EXIT
    circles.exit().remove();

    // ENTER
    const enter = circles.enter()
      .append("circle")
      .attr("class", "flight-node cursor-pointer transition-all duration-1000")
      .attr("r", 2.5)
      .on("click", (event, d) => onFlightSelect(d));

    enter.append("title");

    // UPDATE + ENTER
    circles.merge(enter as any)
      .attr("cx", d => projection([d.longitude, d.latitude])?.[0] || 0)
      .attr("cy", d => projection([d.longitude, d.latitude])?.[1] || 0)
      .attr("fill", d => {
        if (selectedFlight?.id === d.id) return "#ffffff";
        return d.delayMinutes > 0 ? "#facc15" : "#ef4444";
      })
      .attr("stroke", d => selectedFlight?.id === d.id ? "#ef4444" : "none")
      .attr("stroke-width", d => selectedFlight?.id === d.id ? 2 : 0)
      .select("title")
      .text(d => `${d.callsign} | ${d.origin} -> ${d.destination}`);

    // --- Render Prediction Path ---
    pathG.selectAll("*").remove(); // Clear previous path

    if (selectedFlight) {
      const liveFlightData = flights.find(f => f.id === selectedFlight.id) || selectedFlight;
      const trajectory = calculatePredictionPath(liveFlightData, 30, 15);
      
      const lineGenerator = d3.line<[number, number]>()
        .x(d => projection(d)?.[0] || 0)
        .y(d => projection(d)?.[1] || 0)
        .curve(d3.curveBasis);

      // Prediction line
      pathG.append("path")
        .datum(trajectory)
        .attr("fill", "none")
        .attr("stroke", "#ef4444")
        .attr("stroke-width", 1.5)
        .attr("stroke-dasharray", "4,4")
        .attr("d", lineGenerator)
        .attr("class", "prediction-path opacity-70")
        .style("filter", "drop-shadow(0 0 3px rgba(239, 68, 68, 0.5))");

      // Prediction end marker
      const lastPoint = trajectory[trajectory.length - 1];
      const projectedLast = projection(lastPoint);
      if (projectedLast) {
        pathG.append("circle")
          .attr("cx", projectedLast[0])
          .attr("cy", projectedLast[1])
          .attr("r", 3)
          .attr("fill", "#ef4444")
          .attr("opacity", 0.8);
          
        pathG.append("text")
          .attr("x", projectedLast[0] + 8)
          .attr("y", projectedLast[1] + 4)
          .attr("fill", "#ef4444")
          .attr("font-family", "JetBrains Mono")
          .attr("font-size", "8px")
          .attr("font-weight", "bold")
          .text("T+30M ETA");
      }
    }

    // Update Live Feed Ticker
    if (flights.length > 0 && Math.random() > 0.7) {
      const randomFlight = flights[Math.floor(Math.random() * flights.length)];
      setFeed(prev => {
        const newLine = `[${new Date().toLocaleTimeString()}] SIG_RECV: ${randomFlight.callsign} @ ${randomFlight.altitude}FT POS:${randomFlight.latitude.toFixed(2)},${randomFlight.longitude.toFixed(2)}`;
        return [newLine, ...prev].slice(0, 5);
      });
    }
  }, [flights, selectedFlight, onFlightSelect]);

  return (
    <div className="relative w-full h-[500px] bg-black rounded-lg border border-red-900/50 overflow-hidden shadow-2xl group">
      {/* Legend Overlay */}
      <div className="absolute top-4 left-4 z-10 bg-black/80 p-3 border border-red-900/40 rounded text-[10px] font-mono backdrop-blur-sm">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-2 h-2 bg-red-600 rounded-full shadow-[0_0_8px_rgba(239,68,68,0.5)]"></div>
          <span className="text-zinc-300 uppercase">Active Operative</span>
        </div>
        <div className="flex items-center gap-2 mb-2">
          <div className="w-2 h-2 bg-yellow-400 rounded-full animate-pulse shadow-[0_0_8px_rgba(250,204,21,0.5)]"></div>
          <span className="text-zinc-300 uppercase">Delay Alert</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-[1px] bg-red-500 border-t border-dashed border-red-500"></div>
          <span className="text-zinc-300 uppercase">Trajectory Path</span>
        </div>
      </div>

      {/* Live Feed Overlay */}
      <div className="absolute bottom-4 left-4 z-10 w-64 bg-black/90 p-2 border border-red-900/20 rounded font-mono text-[8px] text-red-500/70 pointer-events-none">
        <div className="flex items-center gap-2 mb-1 border-b border-red-900/20 pb-1">
          <div className="w-1.5 h-1.5 bg-red-600 rounded-full animate-ping"></div>
          <span className="font-bold uppercase tracking-widest">Live Data Stream</span>
        </div>
        {feed.map((line, i) => (
          <div key={i} className="whitespace-nowrap overflow-hidden text-ellipsis opacity-80" style={{ opacity: 1 - i * 0.15 }}>
            {line}
          </div>
        ))}
      </div>

      <div className="absolute inset-0 pointer-events-none overflow-hidden rounded-lg">
          <div className="radar-scan absolute inset-0 origin-center opacity-5"></div>
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_transparent_20%,_rgba(0,0,0,0.6)_100%)]"></div>
      </div>

      <svg ref={svgRef} className="w-full h-full">
        <g ref={mapGroupRef} />
        <g ref={pathGroupRef} />
        <g ref={flightGroupRef} />
      </svg>
    </div>
  );
};

export default FlightMap;
