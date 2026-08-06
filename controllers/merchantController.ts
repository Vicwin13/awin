import {Request, Response} from 'express';

import Merchant from '../models/Merchant.js';
import crypto from 'crypto';
import env from '../config/env.js';
import {sendResetEmail} from '../config/emailService.js';

// @desc    Initiate forgot password sequence
// @route   POST /api/auth/forgot-password
export const forgotPassword = async (req: Request, res: Response): Promise<void> => {
    try{
        const {email} = req.body;
        if (!email) {
            res.status(400).json({message: 'Email is required'});
            return;
        }

        const merchant = await Merchant.findOne({email});
        if(!merchant){
            res.status(404).json({message: 'Merchant with this email not found'});
            return;
        }

        const resetToken = crypto.randomBytes(32).toString('hex');

        merchant.resetPasswordToken = crypto.createHash('sha256').update(resetToken).digest('hex');
        merchant.resetPasswordExpires = new Date(Date.now() + 15 * 60 * 1000);
        await merchant.save();

        // Generate reset URL pointing to the frontend app (not the API server),
        // which serves the "new password" form and then calls this API.
        // Strip any trailing slash from FRONTEND_URL to avoid a double slash.
        const base = env.FRONTEND_URL.replace(/\/+$/, '');
        // Use a query param (not a path segment) so it matches the frontend's
        // existing /reset-password page, which reads the token from the URL.
        const resetUrl = `${base}/reset-password?token=${resetToken}`;

        const emailResponse = await sendResetEmail(email, resetUrl);
        if(!emailResponse.success){
            res.status(500).json({message: 'Failed to send reset email', error: emailResponse.error});
            return;
        }

        res.status(200).json({status: "success", message: 'Password reset email sent successfully'});
    } catch(error:any){
        res.status(500).json({message: 'Internal server error', error: error.message });
    }
};

// Helper: look up a merchant by a raw reset token (hashes it the same way it was stored)
const findMerchantByResetToken = async (token: string) => {
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
    return Merchant.findOne({
        resetPasswordToken: hashedToken,
        resetPasswordExpires: {$gt: new Date()}
    });
};

// @desc    Verify a reset token is still valid (called by the frontend before showing the form)
// @route   GET /api/auth/reset-password?token=xyz123
export const verifyResetToken = async (req: Request, res: Response): Promise<void> => {
    try{
        const merchant = await findMerchantByResetToken(String(req.query.token));
        if(!merchant){
            res.status(400).json({message: 'Invalid or expired password reset token'});
            return;
        }
        res.status(200).json({status: "success", message: 'Token is valid'});
    } catch(error:any){
        res.status(500).json({message: 'Internal server error', error: error.message});
    }
};

// @desc    Submit new password using token
// @route   PATCH /api/auth/reset-password?token=xyz123
export const resetPassword = async (req: Request, res: Response): Promise<void> => {
    try{
        const {token} = req.query;
        const {newPassword, confirmPassword} = req.body;
        if(!newPassword || newPassword !== confirmPassword){
            res.status(400).json({message: 'New password and confirmation are required and must match'});
            return;
        }

          const merchant = await findMerchantByResetToken(String(token));
          if(!merchant){
            res.status(400).json({message: 'Invalid or expired password reset token'});
            return;
          }

            merchant.password = newPassword;
            merchant.resetPasswordToken = undefined;
            merchant.resetPasswordExpires = undefined;
            await merchant.save();

            res.status(200).json({status: "success", message: 'Password has been reset successfully'});
    } catch(error:any){
        res.status(500).json({message: 'Internal server error', error: error.message});
    }
};