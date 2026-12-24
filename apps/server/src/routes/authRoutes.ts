import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { db } from '../db/repository';
import { seedDefaultUnitsForTenant } from '../db/initDb';
import { config } from '../config';
import { authenticateToken, requireAdmin, requireSuperAdmin, AuthRequest } from '../middlewares/auth';

const router = Router();

// Check if system has at least one company/admin registered
router.get('/status', async (req, res) => {
  try {
    const adminCount = await db.countAdmins();

    res.json({
      initialized: adminCount > 0,
      companyName: null,
      multiTenant: true,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Register a new Company and its root Admin account
router.post('/register-initial', async (req, res) => {
  try {
    const { companyName, username, password, fullName } = req.body;

    if (!companyName || !username || !password || !fullName) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    const existingCompany = await db.findCompanyByName(companyName.trim());
    if (existingCompany) {
      return res.status(400).json({ error: 'A company with this name already exists. Please login instead.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    // 1. Create Company Profile
    const company = await db.createCompany(companyName.trim());

    // 2. Seed default units for this company
    await seedDefaultUnitsForTenant(company.id);

    // 3. Create Root Admin User scoped to this company
    const admin = await db.createUserInCompany(company.id, {
      username: username.trim(),
      passwordHash,
      fullName: fullName.trim(),
      role: 'ADMIN',
    });

    const token = jwt.sign(
      {
        id: admin.id,
        username: admin.username,
        fullName: admin.fullName,
        role: admin.role,
        companyId: company.id,
        companyName: company.companyName,
      },
      config.jwtSecret,
      { expiresIn: '30d' }
    );

    res.status(201).json({
      message: 'Company registered successfully',
      token,
      user: {
        id: admin.id,
        username: admin.username,
        fullName: admin.fullName,
        role: admin.role,
      },
      company,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Rate limiting map for login protection (max 10 failed attempts per 15 minutes)
const loginFailures = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const entry = loginFailures.get(key);
  if (!entry) return true;
  if (now > entry.resetAt) {
    loginFailures.delete(key);
    return true;
  }
  return entry.count < 10;
}

function registerFailure(key: string) {
  const now = Date.now();
  const entry = loginFailures.get(key);
  if (!entry || now > entry.resetAt) {
    loginFailures.set(key, { count: 1, resetAt: now + 15 * 60 * 1000 });
  } else {
    entry.count += 1;
  }
}

function registerSuccess(key: string) {
  loginFailures.delete(key);
}

// Login for Admin and Employee
router.post('/login', async (req, res) => {
  try {
    const { companyName, username, password } = req.body;

    if (!companyName || !companyName.trim() || !username || !password) {
      return res.status(400).json({ error: 'Company name, username, and password are required' });
    }

    const clientKey = `${req.ip || 'unknown'}:${companyName.trim().toLowerCase()}:${username.trim().toLowerCase()}`;
    if (!checkRateLimit(clientKey)) {
      return res.status(429).json({
        error: 'Too many failed login attempts. Please wait 15 minutes before retrying.',
      });
    }

    const company = await db.findCompanyByName(companyName.trim());
    if (!company) {
      registerFailure(clientKey);
      return res.status(401).json({ error: 'Invalid company name, username, or password' });
    }

    const user = await db.findUserByUsernameInCompany(company.id, username.trim());

    if (!user || !user.isActive) {
      registerFailure(clientKey);
      return res.status(401).json({ error: 'Invalid credentials or inactive account' });
    }

    const validPassword = await bcrypt.compare(password, user.passwordHash);
    if (!validPassword) {
      registerFailure(clientKey);
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    registerSuccess(clientKey);

    const token = jwt.sign(
      {
        id: user.id,
        username: user.username,
        fullName: user.fullName,
        role: user.role,
        companyId: company.id,
        companyName: company.companyName,
      },
      config.jwtSecret,
      { expiresIn: '30d' }
    );

    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        fullName: user.fullName,
        role: user.role,
      },
      companyName: company.companyName,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Current user profile
router.get('/me', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const user = await db.findUserById(req.user!.id);
    const company = await db.findCompanyById(req.user!.companyId);

    res.json({ user, company });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Admin Only: List employees
// Admin Only: List staff accounts (accessible to Admin & Read-Only Admin)
router.get('/employees', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const employees = await db.listEmployees();
    res.json(employees);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Full Admin Only: Create staff account (Employee or Read-Only Admin)
router.post('/employees', authenticateToken, requireSuperAdmin, async (req, res) => {
  try {
    const { username, password, fullName, role } = req.body;

    if (!username || !password || !fullName) {
      return res.status(400).json({ error: 'Username, password and full name are required' });
    }

    const existing = await db.findUserByUsername(username.trim());
    if (existing) {
      return res.status(400).json({ error: 'Username already exists' });
    }

    const assignedRole: 'EMPLOYEE' | 'READ_ONLY_ADMIN' =
      role === 'READ_ONLY_ADMIN' ? 'READ_ONLY_ADMIN' : 'EMPLOYEE';

    const passwordHash = await bcrypt.hash(password, 10);

    const employee = await db.createUser({
      username: username.trim(),
      passwordHash,
      fullName: fullName.trim(),
      role: assignedRole,
    });

    res.status(201).json(employee);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Authenticated User: Update own username, full name, or password
router.patch('/profile', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.id;
    const { username, fullName, newPassword, currentPassword } = req.body;

    if (!username && !fullName && !newPassword) {
      return res.status(400).json({
        error: 'At least one field (username, fullName, or newPassword) is required to update.',
      });
    }

    const currentUser = await db.findUserById(userId);
    if (!currentUser) {
      return res.status(404).json({ error: 'User account not found' });
    }

    // If new password is provided, verify current password if passed or if non-admin
    if (newPassword) {
      if (typeof newPassword !== 'string' || newPassword.trim().length < 4) {
        return res.status(400).json({ error: 'New password must be at least 4 characters long' });
      }
      if (currentPassword) {
        const valid = await bcrypt.compare(currentPassword, currentUser.passwordHash);
        if (!valid) {
          return res.status(401).json({ error: 'Current password does not match' });
        }
      }
    }

    const updateData: any = {};
    if (username && username.trim()) {
      if (username.trim().length < 3) {
        return res.status(400).json({ error: 'Username must be at least 3 characters long' });
      }
      updateData.username = username.trim();
    }
    if (fullName && fullName.trim()) {
      updateData.fullName = fullName.trim();
    }
    if (newPassword) {
      updateData.passwordHash = await bcrypt.hash(newPassword.trim(), 10);
    }

    const updated = await db.updateUser(userId, updateData);
    if (!updated) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Refresh JWT with new username / credentials
    const company = await db.findCompanyById(req.user!.companyId);
    const token = jwt.sign(
      {
        id: updated.id,
        username: updated.username,
        fullName: updated.fullName,
        role: updated.role,
        companyId: req.user!.companyId,
        companyName: company ? company.companyName : req.user!.companyName,
      },
      config.jwtSecret,
      { expiresIn: '30d' }
    );

    res.json({
      message: 'Account credentials updated successfully',
      token,
      user: {
        id: updated.id,
        username: updated.username,
        fullName: updated.fullName,
        role: updated.role,
      },
      companyName: company ? company.companyName : 'ERP System',
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message || 'Failed to update credentials' });
  }
});

// Full Admin Only: Update employee/staff username, full name, role, status, or password
router.patch('/employees/:id', authenticateToken, requireSuperAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { username, fullName, role, isActive, newPassword } = req.body;

    const data: any = {};
    if (typeof isActive === 'boolean') data.isActive = isActive;

    if (username && username.trim()) {
      if (username.trim().length < 3) {
        return res.status(400).json({ error: 'Username must be at least 3 characters long' });
      }
      data.username = username.trim();
    }

    if (fullName && fullName.trim()) {
      data.fullName = fullName.trim();
    }

    if (role && (role === 'EMPLOYEE' || role === 'READ_ONLY_ADMIN')) {
      data.role = role;
    }

    if (newPassword) {
      if (typeof newPassword !== 'string' || newPassword.trim().length < 4) {
        return res.status(400).json({ error: 'Password must be at least 4 characters long' });
      }
      data.passwordHash = await bcrypt.hash(newPassword.trim(), 10);
    }

    const updated = await db.updateUser(id, data);
    if (!updated) {
      return res.status(404).json({ error: 'Staff account not found' });
    }
    res.json(updated);
  } catch (error: any) {
    res.status(400).json({ error: error.message || 'Failed to update staff user' });
  }
});

export default router;
