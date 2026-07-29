import {Request, Response} from 'express';

import Merchant from '../models/Merchant.js';
import crypto from 'crypto';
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

        const resetUrl = `http://localhost:3000/reset-password/${resetToken}`;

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

// @desc    Submit new password using token
// @route   PATCH /api/auth/reset-password/:token
export const resetPassword = async (req: Request, res: Response): Promise<void> => {
    try{
        const {token} = req.params;
        const {email, newPassword, confirmPassword} = req.body;
        if(!email || !newPassword || newPassword !== confirmPassword){
            res.status(400).json({message: 'Email, new password and confirmation are required and must match'});
            return;
        }
          const hashedToken = crypto.createHash('sha256').update(token.toString()).digest('hex');

          const merchant = await Merchant.findOne({
            email,
            resetPasswordToken: hashedToken,
            resetPasswordExpires: {$gt: new Date()}
          });
          if(!merchant){
            res.status(400).json({message: 'Invalid or expired password reset token'});
            return
          }

            merchant.password = newPassword;
            merchant.resetPasswordToken = undefined;
            merchant.resetPasswordExpires = undefined;
            await merchant.save();

            res.status(200).json({status: "success", message: 'Password has been reset successfully'});
    } catch(error:any){{
        res.status(500).json({message: 'Internal server error'});
        
    }
    }
};