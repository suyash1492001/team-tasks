import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

import { User } from '../models/User';
import { Team } from '../models/Team';
import { Task } from '../models/Task';

async function seed() {
  const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/team-tasks';
  await mongoose.connect(uri);
  console.log('Connected to MongoDB');

  // Clean up
  await Promise.all([User.deleteMany({}), Team.deleteMany({}), Task.deleteMany({})]);

  // Create users
  const admin = await User.create({
    name: 'Admin User', email: 'admin@example.com', password: 'admin123', role: 'admin',
  });
  const alice = await User.create({
    name: 'Alice Johnson', email: 'alice@example.com', password: 'password123', role: 'user',
  });
  const bob = await User.create({
    name: 'Bob Smith', email: 'bob@example.com', password: 'password123', role: 'user',
  });
  const carol = await User.create({
    name: 'Carol Williams', email: 'carol@example.com', password: 'password123', role: 'user',
  });

  // Create teams
  const frontendTeam = await Team.create({
    name: 'Frontend Team',
    description: 'Responsible for UI/UX development',
    members: [admin._id, alice._id, bob._id],
    createdBy: admin._id,
  });
  const backendTeam = await Team.create({
    name: 'Backend Team',
    description: 'Responsible for APIs and infrastructure',
    members: [admin._id, carol._id, bob._id],
    createdBy: admin._id,
  });

  // Update user teams
  await User.findByIdAndUpdate(admin._id, { teams: [frontendTeam._id, backendTeam._id] });
  await User.findByIdAndUpdate(alice._id, { teams: [frontendTeam._id] });
  await User.findByIdAndUpdate(bob._id, { teams: [frontendTeam._id, backendTeam._id] });
  await User.findByIdAndUpdate(carol._id, { teams: [backendTeam._id] });

  // Create tasks
  const tasks = [
    { title: 'Design new landing page', description: 'Redesign the main landing page with updated brand guidelines', status: 'done', priority: 'high', assignedTo: alice._id, team: frontendTeam._id, createdBy: admin._id, tags: ['design', 'ui'] },
    { title: 'Implement dark mode', description: 'Add dark mode support across all pages', status: 'in_progress', priority: 'medium', assignedTo: bob._id, team: frontendTeam._id, createdBy: alice._id, tags: ['feature', 'ui'] },
    { title: 'Fix mobile navigation bug', description: 'Navigation menu not closing on mobile after item click', status: 'todo', priority: 'high', assignedTo: alice._id, team: frontendTeam._id, createdBy: admin._id, tags: ['bug', 'mobile'] },
    { title: 'Optimize API response times', description: 'Profile and optimize slow endpoints', status: 'in_progress', priority: 'high', assignedTo: carol._id, team: backendTeam._id, createdBy: admin._id, tags: ['performance', 'backend'] },
    { title: 'Set up CI/CD pipeline', description: 'Configure GitHub Actions for automated testing and deployment', status: 'done', priority: 'medium', assignedTo: bob._id, team: backendTeam._id, createdBy: admin._id, tags: ['devops'] },
    { title: 'Database indexing audit', description: 'Review and optimize MongoDB indexes', status: 'todo', priority: 'low', assignedTo: carol._id, team: backendTeam._id, createdBy: carol._id, tags: ['database'] },
    { title: 'Write unit tests for auth', description: 'Add comprehensive tests for authentication flows', status: 'todo', priority: 'medium', team: backendTeam._id, createdBy: admin._id, tags: ['testing'] },
    { title: 'Accessibility audit', description: 'Run WCAG 2.1 AA compliance check', status: 'todo', priority: 'low', assignedTo: alice._id, team: frontendTeam._id, createdBy: alice._id, tags: ['a11y'] },
  ];

  await Task.insertMany(tasks);

  console.log('✅ Seed complete!');
  console.log('Admin: admin@example.com / admin123');
  console.log('User:  alice@example.com / password123');
  await mongoose.disconnect();
}

seed().catch(console.error);
